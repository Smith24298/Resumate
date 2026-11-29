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
    })
  },

  getCurrentUser(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me')
  },

  refresh(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/refresh-token', { method: 'POST' })
  },

  logout(): Promise<LogoutResponse> {
    return apiRequest<LogoutResponse>('/auth/logout', { method: 'POST' })
  },
}
