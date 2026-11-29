import { ApiError } from '../apiClient'
import { authApi } from './api'
import type { AuthUser } from './types'

let inFlightRefresh: Promise<AuthUser> | null = null

/** Share one refresh request across every caller that sees an unusable access cookie. */
export function refreshSessionOnce(): Promise<AuthUser> {
  if (!inFlightRefresh) {
    inFlightRefresh = authApi.refresh().finally(() => {
      inFlightRefresh = null
    })
  }

  return inFlightRefresh
}

/**
 * Read the current user. When the access cookie is rejected, use the existing
 * refresh cookie once and retry. If both calls fail, the error is propagated.
 */
export async function getCurrentUserWithRefresh(): Promise<AuthUser> {
  try {
    return await authApi.getCurrentUser()
  } catch (error) {
    if (!isUnauthorized(error)) throw error

    await refreshSessionOnce()
    return authApi.getCurrentUser()
  }
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}
