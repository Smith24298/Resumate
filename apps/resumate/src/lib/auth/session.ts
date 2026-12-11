import { authApi } from './api'
import type { AuthUser } from './types'

export { isUnauthorized, refreshSessionOnce } from '../apiClient'

/**
 * Read the current user. The Axios response interceptor already performs the
 * shared refresh-and-retry on 401, so this is the explicit session-check entry
 * point used during startup and protected-route restoration.
 */
export function getCurrentUserWithRefresh(): Promise<AuthUser> {
  return authApi.getCurrentUser()
}
