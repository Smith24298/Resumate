import { createContext, useContext } from 'react'

import type { AuthUser, LoginData, RegisterData } from '../lib/auth'

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'error'

export interface AuthContextType {
  user: AuthUser | null
  status: AuthStatus
  error: string | null
  register: (data: RegisterData) => Promise<void>
  signIn: (data: LoginData) => Promise<void>
  signOut: () => Promise<void>
  expireSession: () => void
  retry: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
