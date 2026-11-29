import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ApiError } from '../lib/apiClient'
import { authApi } from '../lib/auth/api'
import {
  getCurrentUserWithRefresh,
  isUnauthorized,
  refreshSessionOnce,
} from '../lib/auth/session'
import {
  clearSessionHint,
  hasSessionHint,
  setSessionHint,
} from '../lib/auth/sessionHint'
import { AuthContext, type AuthContextValue, type AuthNotice, type AuthStatus } from './authContext'

const SESSION_EXPIRED_NOTICE: AuthNotice = {
  message: 'Your session has expired. Please sign in again.',
  tone: 'error',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    hasSessionHint() ? 'loading' : 'unauthenticated',
  )
  const [user, setUser] = useState<AuthContextValue['user']>(null)
  const [notice, setNotice] = useState<AuthNotice | null>(null)
  const restoreStarted = useRef(false)

  const showNotice = useCallback((next: AuthNotice) => setNotice(next), [])
  const clearNotice = useCallback(() => setNotice(null), [])

  useEffect(() => {
    if (!hasSessionHint()) return

    // React StrictMode runs effects twice in development; restore only once.
    if (restoreStarted.current) return
    restoreStarted.current = true

    getCurrentUserWithRefresh()
      .then((currentUser) => {
        setSessionHint()
        setUser(currentUser)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        clearSessionHint()
        setUser(null)
        setStatus('unauthenticated')
        if (isUnauthorized(error)) showNotice(SESSION_EXPIRED_NOTICE)
      })
  }, [showNotice])

  const register = useCallback(
    async (payload: Parameters<AuthContextValue['register']>[0]) => {
      clearNotice()
      return authApi.register(payload)
    },
    [clearNotice],
  )

  const login = useCallback(
    async (payload: Parameters<AuthContextValue['login']>[0]) => {
      clearNotice()
      const currentUser = await authApi.login(payload)
      setSessionHint()
      setUser(currentUser)
      setStatus('authenticated')
      return currentUser
    },
    [clearNotice],
  )

  const logout = useCallback(async (): Promise<ApiError | null> => {
    let serverError: ApiError | null = null

    try {
      await authApi.logout()
    } catch (error) {
      serverError =
        error instanceof ApiError
          ? error
          : new ApiError('Unable to complete logout.', 0, error)
    }

    clearSessionHint()
    setUser(null)
    setStatus('unauthenticated')
    showNotice(
      serverError
        ? {
            message: `Signed out on this device, but the server could not confirm logout: ${serverError.message}`,
            tone: 'error',
          }
        : { message: 'You have been signed out.', tone: 'success' },
    )

    return serverError
  }, [showNotice])

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const refreshedUser = await refreshSessionOnce()
      setSessionHint()
      setUser(refreshedUser)
      setStatus('authenticated')
      clearNotice()
      return true
    } catch {
      clearSessionHint()
      setUser(null)
      setStatus('unauthenticated')
      showNotice(SESSION_EXPIRED_NOTICE)
      return false
    }
  }, [clearNotice, showNotice])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      notice,
      register,
      login,
      logout,
      refreshSession,
      showNotice,
      clearNotice,
    }),
    [
      status,
      user,
      notice,
      register,
      login,
      logout,
      refreshSession,
      showNotice,
      clearNotice,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
