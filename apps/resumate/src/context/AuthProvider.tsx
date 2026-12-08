// Owns authentication state for the SPA.
//
// Startup uses a non-secret localStorage hint to decide whether to call
// `/users/me` (with one shared refresh retry). Login/register/refresh set the
// hint; logout, expiry or a failed refresh clear auth state. JWTs stay in
// backend-managed HttpOnly cookies and are never read here.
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
import { onSessionExpired } from '../lib/auth/sessionEvents'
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
  const restorePromise = useRef<Promise<boolean> | null>(null)

  const showNotice = useCallback((next: AuthNotice) => setNotice(next), [])
  const clearNotice = useCallback(() => setNotice(null), [])

  const restoreSession = useCallback((): Promise<boolean> => {
    if (!restorePromise.current) {
      const hintWasPresent = hasSessionHint()
      setStatus((current) => (current === 'loading' ? current : 'loading'))

      restorePromise.current = (async () => {
        try {
          const currentUser = await getCurrentUserWithRefresh()
          setSessionHint()
          setUser(currentUser)
          setStatus('authenticated')
          return true
        } catch (error) {
          clearSessionHint()
          setUser(null)
          setStatus('unauthenticated')
          if (hintWasPresent && isUnauthorized(error)) {
            showNotice(SESSION_EXPIRED_NOTICE)
          }
          return false
        }
      })()
    }

    return restorePromise.current
  }, [showNotice])

  useEffect(() => {
    if (!hasSessionHint()) return
    void restoreSession()
  }, [restoreSession])

  useEffect(() => {
    return onSessionExpired(() => {
      restorePromise.current = Promise.resolve(false)
      clearSessionHint()
      setUser(null)
      setStatus('unauthenticated')
      showNotice(SESSION_EXPIRED_NOTICE)
    })
  }, [showNotice])

  const register = useCallback(
    async (payload: Parameters<AuthContextValue['register']>[0]) => {
      clearNotice()
      const currentUser = await authApi.register(payload)
      restorePromise.current = null
      setSessionHint()
      setUser(currentUser)
      setStatus('authenticated')
      return currentUser
    },
    [clearNotice],
  )

  const login = useCallback(
    async (payload: Parameters<AuthContextValue['login']>[0]) => {
      clearNotice()
      const currentUser = await authApi.login(payload)
      restorePromise.current = null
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

    restorePromise.current = Promise.resolve(false)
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

  const endLocalSession = useCallback(
    (nextNotice?: AuthNotice) => {
      restorePromise.current = Promise.resolve(false)
      clearSessionHint()
      setUser(null)
      setStatus('unauthenticated')
      if (nextNotice) showNotice(nextNotice)
    },
    [showNotice],
  )

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const refreshedUser = await refreshSessionOnce()
      restorePromise.current = null
      setSessionHint()
      setUser(refreshedUser)
      setStatus('authenticated')
      clearNotice()
      return true
    } catch {
      restorePromise.current = Promise.resolve(false)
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
      endLocalSession,
      refreshSession,
      restoreSession,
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
      endLocalSession,
      refreshSession,
      restoreSession,
      showNotice,
      clearNotice,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
