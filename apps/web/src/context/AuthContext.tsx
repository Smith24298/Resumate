import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { ApiError, setUnauthorizedHandler } from '../lib/api'
import {
  getCurrentUser,
  login,
  logout,
  refreshSession,
  register,
  type AuthUser,
  type LoginData,
  type RegisterData,
} from '../lib/auth'
import { AuthContext, type AuthStatus } from './authContext'

// StrictMode mounts effects twice in development. Sharing one in-flight request
// prevents two concurrent refreshes from racing the backend's token rotation.
let sessionRequest: Promise<AuthUser | null> | null = null
let refreshRequest: Promise<boolean> | null = null

function loadSession(): Promise<AuthUser | null> {
  if (!sessionRequest) {
    sessionRequest = (async () => {
      try {
        return await getCurrentUser()
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          try {
            return await refreshSession()
          } catch (refreshError) {
            // No usable session cookie (or a rejected refresh family) is a
            // normal unauthenticated state, not a session-restore failure.
            if (refreshError instanceof ApiError && refreshError.status === 401) {
              return null
            }
            throw refreshError
          }
        }
        throw error
      }
    })().finally(() => {
      sessionRequest = null
    })
  }

  return sessionRequest
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    void loadSession().then(
      (currentUser) => {
        if (!active) return
        setUser(currentUser)
        setStatus(currentUser ? 'authenticated' : 'unauthenticated')
        setError(null)
      },
      (reason: unknown) => {
        if (!active) return
        setUser(null)
        setError(
          reason instanceof ApiError
            ? reason.message
            : 'Unable to restore your session.',
        )
        setStatus('error')
      },
    )

    return () => {
      active = false
    }
  }, [attempt])

  const registerAccount = useCallback(async (data: RegisterData) => {
    await register(data)
  }, [])

  const signIn = useCallback(async (data: LoginData) => {
    const loggedInUser = await login(data)
    setUser(loggedInUser)
    setStatus('authenticated')
    setError(null)
  }, [])

  const signOut = useCallback(async () => {
    // Wait for the backend to clear cookies before the UI leaves the protected
    // route. A failed request must still clear local state so the user is not
    // left appearing signed in with an unusable session.
    try {
      await logout()
    } finally {
      setUser(null)
      setStatus('unauthenticated')
      setError(null)
    }
  }, [])

  const expireSession = useCallback(() => {
    setUser(null)
    setStatus('unauthenticated')
    setError(null)
  }, [])

  const tryRefresh = useCallback(async () => {
    if (!refreshRequest) {
      refreshRequest = (async () => {
        try {
          const refreshedUser = await refreshSession()
          setUser(refreshedUser)
          setStatus('authenticated')
          setError(null)
          return true
        } catch {
          expireSession()
          return false
        } finally {
          refreshRequest = null
        }
      })()
    }

    return refreshRequest
  }, [expireSession])

  useEffect(() => {
    setUnauthorizedHandler(tryRefresh)
    return () => setUnauthorizedHandler(null)
  }, [tryRefresh])

  const retry = useCallback(() => {
    setStatus('loading')
    setUser(null)
    setError(null)
    setAttempt((value) => value + 1)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        error,
        register: registerAccount,
        signIn,
        signOut,
        expireSession,
        retry,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
