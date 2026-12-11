import { describe, expect, it, vi } from 'vitest'
import { ApiResumeRepository } from '../apiRepository'
import { createBlankDocument, createSampleDocument } from '../seed'
import { SESSION_EXPIRED_EVENT } from '../../lib/auth/sessionEvents'
import { ApiError } from '../../lib/apiClient'
import { resumeApi, type ResumeRecord } from '../../lib/resumes/api'
import type { ResumeDocument } from '../../model/schema'
import {
  mockHttp,
  type MockHttpRequest,
  type MockHttpResponse,
} from '../../test/httpMock'

function response(body: unknown, status = 200): MockHttpResponse {
  return { status, data: body }
}

function record(
  document: ResumeDocument,
  overrides: Partial<ResumeRecord> = {},
): ResumeRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    title: document.meta.title,
    content: document as unknown as Record<string, unknown>,
    user_id: '22222222-2222-4222-8222-222222222222',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    ...overrides,
  }
}

function bodyOf(request: MockHttpRequest): Record<string, unknown> {
  return JSON.parse(String(request.data ?? '{}')) as Record<string, unknown>
}

describe('ApiResumeRepository', () => {
  it('lists resumes from the backend and derives card metadata from content', async () => {
    const document = createSampleDocument('Sample')
    const http = mockHttp(response([record(document)]))

    const summaries = await new ApiResumeRepository().list()

    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/resumes/',
      method: 'GET',
      withCredentials: true,
    })
    expect(summaries).toEqual([
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Sample',
        templateId: 'classic',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        sectionCount: document.sections.length,
      },
    ])
  })

  it('creates a resume with the document in the backend content field', async () => {
    const created = createBlankDocument('Untitled resume')
    const saved = record(created)
    const http = mockHttp(response([]), response(saved, 201))

    const result = await new ApiResumeRepository().create({ from: 'blank' })

    const createCall = http.requests[1]
    expect(createCall.url).toBe('/api/v1/resumes/')
    expect(createCall.method).toBe('POST')
    expect(bodyOf(createCall)).toMatchObject({
      title: 'Untitled resume',
      content: { schemaVersion: 1 },
    })
    expect(result).toMatchObject({ id: saved.id, meta: { title: 'Untitled resume' } })
  })

  it('returns null for a missing resume and surfaces other errors', async () => {
    const http = mockHttp(
      response({ detail: 'Resume not found.' }, 404),
      response({ detail: 'Server error' }, 500),
    )

    const repository = new ApiResumeRepository()
    await expect(repository.get('missing')).resolves.toBeNull()
    await expect(repository.get('broken')).rejects.toBeInstanceOf(ApiError)
    expect(http.requests[0].url).toBe('/api/v1/resumes/missing')
  })

  it('patches both title and content when autosaving', async () => {
    const document = createBlankDocument('Edited title')
    const saved = record(document, { updated_at: '2026-01-03T00:00:00Z' })
    const http = mockHttp(response(saved))

    const summary = await new ApiResumeRepository().save(saved.id, document)

    const call = http.requests[0]
    expect(call.url).toBe(`/api/v1/resumes/${saved.id}`)
    expect(call.method).toBe('PATCH')
    expect(bodyOf(call)).toMatchObject({
      title: 'Edited title',
      content: { meta: { title: 'Edited title' } },
    })
    expect(summary.updatedAt).toBe('2026-01-03T00:00:00Z')
  })

  it('renames with a title-only PATCH and deletes with DELETE', async () => {
    const document = createBlankDocument('Old title')
    const renamed = record(document, { title: 'New title' })
    const http = mockHttp(response(renamed), response(undefined, 204))

    const repository = new ApiResumeRepository()
    await expect(repository.rename(renamed.id, ' New title ')).resolves.toMatchObject({
      title: 'New title',
    })
    expect(bodyOf(http.requests[0])).toEqual({ title: 'New title' })

    await expect(repository.remove(renamed.id)).resolves.toBeUndefined()
    expect(http.requests[1].method).toBe('DELETE')
  })

  it('duplicates by creating a new backend record with a unique title', async () => {
    const original = createBlankDocument('Original')
    const source = record(original)
    const http = mockHttp(
      response(source),
      response([source]),
      response(
        record(createBlankDocument('Original (copy)'), {
          id: '33333333-3333-4333-8333-333333333333',
          title: 'Original (copy)',
        }),
        201,
      ),
    )

    const copy = await new ApiResumeRepository().duplicate(source.id)

    expect(copy.id).not.toBe(source.id)
    expect(copy.meta.title).toBe('Original (copy)')
    expect(bodyOf(http.requests[2])).toMatchObject({
      title: 'Original (copy)',
    })
  })

  it('uses the backend title when reading content with a stale meta.title', async () => {
    const document = createBlankDocument('Stale title')
    mockHttp(response(record(document, { title: 'Authoritative title' })))

    const loaded = await new ApiResumeRepository().get('any-id')
    expect(loaded?.meta.title).toBe('Authoritative title')
  })
})

describe('resumeApi session handling', () => {
  it('refreshes an expired access cookie once and retries the request', async () => {
    const http = mockHttp(
      response({ detail: 'Authentication required' }, 401),
      response({ id: 'user-1', email: 'user@example.com', full_name: 'User' }),
      response([]),
    )

    await expect(resumeApi.list()).resolves.toEqual([])
    expect(http.requests).toHaveLength(3)
    expect(http.requests[1]).toMatchObject({
      url: '/api/v1/auth/refresh-token',
      method: 'POST',
    })
  })

  it('announces session expiry when refresh fails', async () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)
    mockHttp(
      response({ detail: 'Authentication required' }, 401),
      response({ detail: 'Invalid or expired refresh token' }, 401),
    )

    await expect(resumeApi.list()).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})
