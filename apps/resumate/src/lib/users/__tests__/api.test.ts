import { describe, expect, it } from 'vitest'
import { mockHttp } from '../../../test/httpMock'
import { usersApi } from '../api'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.com',
  full_name: 'Ada Lovelace',
}

describe('usersApi', () => {
  it('loads and updates the profile with cookie credentials', async () => {
    const http = mockHttp(
      { data: user },
      { data: { ...user, full_name: 'Ada Byron' } },
    )

    await expect(usersApi.getProfile()).resolves.toEqual(user)
    await expect(
      usersApi.updateProfile({ full_name: 'Ada Byron' }),
    ).resolves.toEqual({ ...user, full_name: 'Ada Byron' })

    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/users/me',
      method: 'GET',
      withCredentials: true,
    })
    expect(http.requests[1]).toMatchObject({
      url: '/api/v1/users/me',
      method: 'PATCH',
      withCredentials: true,
    })
    expect(JSON.parse(String(http.requests[1].data))).toEqual({
      full_name: 'Ada Byron',
    })
  })

  it('changes the password without triggering an auth refresh', async () => {
    const http = mockHttp({
      status: 400,
      data: { detail: 'Current password is incorrect.' },
    })

    await expect(
      usersApi.changePassword({
        current_password: 'OldPassw0rd!',
        new_password: 'NewPassw0rd!',
      }),
    ).rejects.toMatchObject({
      status: 400,
      message: 'Current password is incorrect.',
    })

    expect(http.requests).toHaveLength(1)
    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/users/me/change-password',
      method: 'POST',
    })
  })

  it('reads and persists the appearance preference', async () => {
    const http = mockHttp(
      { data: { theme: 'system' } },
      { data: { theme: 'dark' } },
    )

    await expect(usersApi.getPreferences()).resolves.toEqual({ theme: 'system' })
    await expect(usersApi.updatePreferences('dark')).resolves.toEqual({
      theme: 'dark',
    })

    expect(http.requests[0]).toMatchObject({
      url: '/api/v1/users/me/preferences',
      method: 'GET',
    })
    expect(http.requests[1]).toMatchObject({
      url: '/api/v1/users/me/preferences',
      method: 'PATCH',
    })
    expect(JSON.parse(String(http.requests[1].data))).toEqual({ theme: 'dark' })
  })
})
