import { describe, expect, it } from 'vitest'
import { ApiError } from '../apiClient'
import { authApi } from '../auth/api'
import { resumeApi } from '../resumes/api'
import { mockHttp } from '../../test/httpMock'

const user = { id: 'user-1', email: 'user@example.com', full_name: 'User' }

describe('Axios API middleware', () => {
  it('normalizes FastAPI 422 details into field errors', async () => {
    mockHttp({
      status: 422,
      data: {
        detail: [
          {
            loc: ['body', 'email'],
            msg: 'Enter a valid email address.',
            type: 'value_error',
          },
        ],
      },
    })

    await expect(
      authApi.login({ email: 'bad', password: 'secret' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      fieldErrors: { email: 'Enter a valid email address.' },
    })
  })

  it('does not refresh a rejected login', async () => {
    const http = mockHttp({
      status: 401,
      data: { detail: 'Invalid email or password' },
    })

    await expect(
      authApi.login({ email: 'user@example.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(ApiError)
    expect(http.requests).toHaveLength(1)
  })

  it('shares one refresh across concurrent 401 responses', async () => {
    let refreshRequests = 0
    let listRequests = 0
    const http = mockHttp((request) => {
      if (request.url.endsWith('/auth/refresh-token')) {
        refreshRequests += 1
        return { data: user }
      }

      listRequests += 1
      return listRequests <= 2
        ? { status: 401, data: { detail: 'Authentication required' } }
        : { data: [] }
    })

    await expect(Promise.all([resumeApi.list(), resumeApi.list()])).resolves.toEqual([
      [],
      [],
    ])
    expect(refreshRequests).toBe(1)
    expect(http.requests).toHaveLength(5)
  })

  it('maps network failures to ApiError status 0', async () => {
    mockHttp({ networkError: true })

    await expect(resumeApi.list()).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'Unable to reach the server. Check your connection and try again.',
    })
  })

  it('reads FastAPI details from Blob error responses', async () => {
    mockHttp({
      status: 500,
      data: new Blob([JSON.stringify({ detail: 'PDF generation failed' })], {
        type: 'application/json',
      }),
    })

    await expect(resumeApi.exportPdf('abc')).rejects.toMatchObject({
      status: 500,
      message: 'PDF generation failed',
    })
  })
})
