import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiResumeRepository } from '../apiRepository'
import { createBlankDocument, createSampleDocument } from '../seed'
import { SESSION_EXPIRED_EVENT } from '../../lib/auth/sessionEvents'
import { ApiError } from '../../lib/apiClient'
import { resumeApi, type ResumeRecord } from '../../lib/resumes/api'
import type { ResumeDocument } from '../../model/schema'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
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

function bodyOf(call: unknown): Record<string, unknown> {
  const init = call as { body?: string }
  return JSON.parse(init.body ?? '{}') as Record<string, unknown>
}

describe('ApiResumeRepository', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists resumes from the backend and derives card metadata from content', async () => {
    const document = createSampleDocument('Sample')
    fetchMock.mockResolvedValueOnce(json([record(document)]))

    const summaries = await new ApiResumeRepository().list()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/resumes/',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    )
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
    fetchMock
      .mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(json(saved, 201))

    const result = await new ApiResumeRepository().create({ from: 'blank' })

    const createCall = fetchMock.mock.calls[1]
    expect(createCall[0]).toBe('/api/v1/resumes/')
    expect((createCall[1] as { method: string }).method).toBe('POST')
    expect(bodyOf(createCall[1])).toMatchObject({
      title: 'Untitled resume',
      content: { schemaVersion: 1 },
    })
    expect(result).toMatchObject({ id: saved.id, meta: { title: 'Untitled resume' } })
  })

  it('returns null for a missing resume and surfaces other errors', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Resume not found.' }, 404))
      .mockResolvedValueOnce(json({ detail: 'Server error' }, 500))

    const repository = new ApiResumeRepository()
    await expect(repository.get('missing')).resolves.toBeNull()
    await expect(repository.get('broken')).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/resumes/missing')
  })

  it('patches both title and content when autosaving', async () => {
    const document = createBlankDocument('Edited title')
    const saved = record(document, { updated_at: '2026-01-03T00:00:00Z' })
    fetchMock.mockResolvedValueOnce(json(saved))

    const summary = await new ApiResumeRepository().save(saved.id, document)

    const call = fetchMock.mock.calls[0]
    expect(call[0]).toBe(`/api/v1/resumes/${saved.id}`)
    expect((call[1] as { method: string }).method).toBe('PATCH')
    expect(bodyOf(call[1])).toMatchObject({
      title: 'Edited title',
      content: { meta: { title: 'Edited title' } },
    })
    expect(summary.updatedAt).toBe('2026-01-03T00:00:00Z')
  })

  it('renames with a title-only PATCH and deletes with DELETE', async () => {
    const document = createBlankDocument('Old title')
    const renamed = record(document, { title: 'New title' })
    fetchMock
      .mockResolvedValueOnce(json(renamed))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const repository = new ApiResumeRepository()
    await expect(repository.rename(renamed.id, ' New title ')).resolves.toMatchObject({
      title: 'New title',
    })
    expect(bodyOf(fetchMock.mock.calls[0][1])).toEqual({ title: 'New title' })

    await expect(repository.remove(renamed.id)).resolves.toBeUndefined()
    expect((fetchMock.mock.calls[1][1] as { method: string }).method).toBe('DELETE')
  })

  it('duplicates by creating a new backend record with a unique title', async () => {
    const original = createBlankDocument('Original')
    const source = record(original)
    fetchMock
      .mockResolvedValueOnce(json(source))
      .mockResolvedValueOnce(json([source]))
      .mockResolvedValueOnce(
        json(record(createBlankDocument('Original (copy)'), {
          id: '33333333-3333-4333-8333-333333333333',
          title: 'Original (copy)',
        }), 201),
      )

    const copy = await new ApiResumeRepository().duplicate(source.id)

    expect(copy.id).not.toBe(source.id)
    expect(copy.meta.title).toBe('Original (copy)')
    expect(bodyOf(fetchMock.mock.calls[2][1])).toMatchObject({
      title: 'Original (copy)',
    })
  })

  it('uses the backend title when reading content with a stale meta.title', async () => {
    const document = createBlankDocument('Stale title')
    fetchMock.mockResolvedValueOnce(
      json(record(document, { title: 'Authoritative title' })),
    )

    const loaded = await new ApiResumeRepository().get('any-id')
    expect(loaded?.meta.title).toBe('Authoritative title')
  })
})

describe('resumeApi session handling', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('refreshes an expired access cookie once and retries the request', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Authentication required' }, 401))
      .mockResolvedValueOnce(
        json({ id: 'user-1', email: 'user@example.com', full_name: 'User' }),
      )
      .mockResolvedValueOnce(json([]))

    await expect(resumeApi.list()).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect((fetchMock.mock.calls[1][1] as { method: string }).method).toBe('POST')
  })

  it('announces session expiry when refresh fails', async () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Authentication required' }, 401))
      .mockResolvedValueOnce(json({ detail: 'Invalid or expired refresh token' }, 401))

    await expect(resumeApi.list()).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})
