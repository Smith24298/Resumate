import { useEffect, useRef, type ReactNode } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../lib/routes'
import { Icon } from '../Icon'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, notice, showNotice, restoreSession } = useAuth()
  const noticeRef = useRef(notice)

  useEffect(() => {
    noticeRef.current = notice
  }, [notice])

  useEffect(() => {
    if (status === 'authenticated' || status === 'loading') return

    let cancelled = false
    void restoreSession().then((restored) => {
      if (cancelled || restored) return

      if (!noticeRef.current) {
        showNotice({ message: 'Sign in to view your session.', tone: 'info' })
      }
      window.location.hash = ROUTES.login
    })

    return () => {
      cancelled = true
    }
  }, [status, restoreSession, showNotice])

  if (status === 'loading') {
    return <SessionLoading label="Restoring your session..." />
  }

  if (status === 'unauthenticated') {
    return <SessionLoading label="Redirecting to sign in..." showSpinner={false} />
  }

  return <>{children}</>
}

export function SessionLoading({
  label,
  showSpinner = true,
}: {
  label: string
  showSpinner?: boolean
}) {
  return (
    <div className="min-h-screen flex items-center justify-center px-page-margin bg-warm-off-white">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-gutter-sm font-body text-body-md text-secondary-text"
      >
        {showSpinner && (
          <Icon name="progress_activity" className="text-title-md animate-spin-slow" />
        )}
        <span>{label}</span>
      </div>
    </div>
  )
}
