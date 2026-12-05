// Thin typed wrappers over auth/profile endpoints. Token handling is cookie-only:
// callers never see or store JWTs. Auth routes opt out of the refresh interceptor
// so a rejected login/registration is returned directly to the form.
import { ApiError, apiRequest } from '../apiClient'
import type {
  AuthUser,
  LoginPayload,
  LogoutResponse,
  RegisterPayload,
} from './types'

export const authApi = {
  register(payload: RegisterPayload): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 409) {
        throw new ApiError(error.message, error.status, error.detail, {
          email: error.message,
        })
      }
      throw error
    })
  },

  login(payload: LoginPayload): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    })
  },

  getCurrentUser(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me')
  },

  logout(): Promise<LogoutResponse> {
    return apiRequest<LogoutResponse>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    })
  },
}
