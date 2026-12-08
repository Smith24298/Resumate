// Typed profile, password, and appearance-preference endpoints. Authentication
// stays cookie-only; these wrappers never handle tokens.
import { apiRequest } from '../apiClient'
import type { AuthUser } from '../auth/types'
import type {
  ChangePasswordPayload,
  ChangePasswordResponse,
  ProfileUpdatePayload,
  UserPreferences,
} from './types'

export const usersApi = {
  getProfile(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me')
  },

  updateProfile(payload: ProfileUpdatePayload): Promise<AuthUser> {
    return apiRequest<AuthUser>('/users/me', {
      method: 'PATCH',
      body: payload,
    })
  },

  changePassword(payload: ChangePasswordPayload): Promise<ChangePasswordResponse> {
    return apiRequest<ChangePasswordResponse>('/users/me/change-password', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    })
  },

  getPreferences(): Promise<UserPreferences> {
    return apiRequest<UserPreferences>('/users/me/preferences')
  },

  updatePreferences(theme: UserPreferences['theme']): Promise<UserPreferences> {
    return apiRequest<UserPreferences>('/users/me/preferences', {
      method: 'PATCH',
      body: { theme },
    })
  },
}
