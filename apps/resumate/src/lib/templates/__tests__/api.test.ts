import { describe, expect, it } from 'vitest'
import { mockHttp } from '../../../test/httpMock'
import { templatesApi, type ResumeTemplateRecord } from '../api'

const record: ResumeTemplateRecord = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Minimal ATS',
  slug: 'minimal-ats',
  description: 'A single-column, parser-friendly layout.',
  category: 'ATS',
  preview: { layout: 'single-column' },
  config: { font: 'sans' },
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('templatesApi', () => {
  it('lists active templates from the backend registry', async () => {
    const http = mockHttp({ data: [record] })

    await expect(templatesApi.list()).resolves.toEqual([record])
    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/templates/',
      method: 'GET',
      withCredentials: true,
    })
  })
})
