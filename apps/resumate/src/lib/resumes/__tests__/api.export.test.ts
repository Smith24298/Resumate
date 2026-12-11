import { describe, expect, it, vi } from 'vitest'
import { resumeApi } from '../api'
import { SESSION_EXPIRED_EVENT } from '../../auth/sessionEvents'
import {
  mockHttp,
  type MockHttpResponse,
} from '../../../test/httpMock'

function pdfResponse(
  body = '%PDF-1.4 test',
  filename = 'my-resume.pdf',
): MockHttpResponse {
  return {
    data: new Blob([body], { type: 'application/pdf' }),
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  }
}

function json(body: unknown, status = 200): MockHttpResponse {
  return { status, data: body }
}

describe('resumeApi.exportPdf', () => {
  it('posts to export endpoint and returns blob/filename', async () => {
    const http = mockHttp(pdfResponse())
    const result = await resumeApi.exportPdf('abc', { title: 'T', content: { schemaVersion: 1 } })

    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/resumes/abc/export/pdf',
      method: 'POST',
      withCredentials: true,
      responseType: 'blob',
    })
    expect(JSON.parse(String(http.requests[0].data))).toEqual({
      title: 'T',
      content: { schemaVersion: 1 },
    })
    expect(result.filename).toBe('my-resume.pdf')
    expect(result.blob.type).toMatch(/pdf/)
  })

  it('refreshes once on 401 and retries', async () => {
    const http = mockHttp(
      json({ detail: 'Authentication required' }, 401),
      json({ id: 'u', email: 'e@e.com', full_name: 'U' }),
      pdfResponse(),
    )

    const result = await resumeApi.exportPdf('abc')

    expect(result.filename).toBe('my-resume.pdf')
    expect(http.requests).toHaveLength(3)
  })

  it('announces session expiry when refresh fails', async () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)
    mockHttp(
      json({ detail: 'Authentication required' }, 401),
      json({ detail: 'Invalid or expired refresh token' }, 401),
    )

    await expect(resumeApi.exportPdf('abc')).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})
