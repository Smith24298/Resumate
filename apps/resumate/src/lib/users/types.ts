/** Shared user/profile contracts mirrored from the backend schemas. */

export type ThemePreference = 'light' | 'dark' | 'system'

export type UserPreferences = {
  theme: ThemePreference
}

export type ProfileUpdatePayload = {
  full_name: string
}

export type ChangePasswordPayload = {
  current_password: string
  new_password: string
}

export type ChangePasswordResponse = {
  message: string
  reauthentication_required: boolean
}
