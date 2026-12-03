import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resumeApi } from '../api'
import { SESSION_EXPIRED_EVENT } from '../../auth/sessionEvents'

function pdfResponse(body = '%PDF-1.4 test', filename = 'my-resume.pdf'): Response {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('resumeApi.exportPdf', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts to export endpoint and returns blob/filename', async () => {
    fetchMock.mockResolvedValueOnce(pdfResponse())
    const result = await resumeApi.exportPdf('abc', { title: 'T', content: { schemaVersion: 1 } })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/resumes/abc/export/pdf',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
    expect(result.filename).toBe('my-resume.pdf')
    expect(result.blob.type).toMatch(/pdf/)
  })

  it('refreshes once on 401 and retries', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Authentication required' }, 401))
      .mockResolvedValueOnce(json({ id: 'u', email: 'e@e.com', full_name: 'U' }))
      .mockResolvedValueOnce(pdfResponse())
    const result = await resumeApi.exportPdf('abc')
    expect(result.filename).toBe('my-resume.pdf')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('announces session expiry when refresh fails', async () => {
    const listener = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, listener)
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'Authentication required' }, 401))
      .mockResolvedValueOnce(json({ detail: 'Invalid or expired refresh token' }, 401))
    await expect(resumeApi.exportPdf('abc')).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
  })
})
