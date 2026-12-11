import { createContext } from 'react'
import type { ApiError } from '../lib/apiClient'
import type {
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../lib/auth/types'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export type AuthNotice = {
  message: string
  tone: 'info' | 'success' | 'error'
}

export type AuthContextValue = {
  status: AuthStatus
  user: AuthUser | null
  notice: AuthNotice | null
  register: (payload: RegisterPayload) => Promise<AuthUser>
  login: (payload: LoginPayload) => Promise<AuthUser>
  logout: () => Promise<ApiError | null>
  endLocalSession: (notice?: AuthNotice) => void
  refreshSession: () => Promise<boolean>
  restoreSession: () => Promise<boolean>
  showNotice: (notice: AuthNotice) => void
  clearNotice: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
