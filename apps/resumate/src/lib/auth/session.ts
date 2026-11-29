import { ApiError } from '../apiClient'
import { authApi } from './api'
import type { AuthUser } from './types'

let inFlightRefresh: Promise<AuthUser> | null = null

/** Share one refresh request across every caller that sees an expired access token. */
export function refreshSessionOnce(): Promise<AuthUser> {
  if (!inFlightRefresh) {
    inFlightRefresh = authApi.refresh().finally(() => {
      inFlightRefresh = null
    })
  }

  return inFlightRefresh
}

/**
 * Read the current user, rotating the refresh token at most once when the
 * access-token cookie has expired. Network and server failures are not treated
 * as expired sessions.
 */
export async function getCurrentUserWithRefresh(): Promise<AuthUser> {
  try {
    return await authApi.getCurrentUser()
  } catch (error) {
    if (!shouldRefreshAfterUnauthorized(error)) throw error

    await refreshSessionOnce()
    return authApi.getCurrentUser()
  }
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

export function isAnonymousUnauthorized(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    error.message === 'Authentication required'
  )
}

function shouldRefreshAfterUnauthorized(error: unknown): boolean {
  return isUnauthorized(error) && !isAnonymousUnauthorized(error)
}
