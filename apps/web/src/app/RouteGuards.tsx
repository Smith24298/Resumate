import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '../context/authContext'
import { ErrorScreen, LoadingScreen } from './AppStates'

interface RedirectState {
  from?: string
}

function redirectPath(state: unknown): string {
  if (typeof state !== 'object' || state === null) return '/'
  const from = (state as RedirectState).from
  return typeof from === 'string' && from.startsWith('/') ? from : '/'
}

export function ProtectedRoute() {
  const { status, error, retry } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <LoadingScreen label="Restoring your session…" />
  }

  if (status === 'error') {
    return <ErrorScreen message={error} onRetry={retry} />
  }

  if (status === 'unauthenticated') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}

export function PublicOnlyRoute() {
  const { status, error, retry } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <LoadingScreen label="Checking your session…" />
  }

  if (status === 'error') {
    return <ErrorScreen message={error} onRetry={retry} />
  }

  if (status === 'authenticated') {
    return <Navigate to={redirectPath(location.state)} replace />
  }

  return <Outlet />
}
