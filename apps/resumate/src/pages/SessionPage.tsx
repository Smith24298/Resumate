import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthNoticeBanner } from '../components/auth/AuthNoticeBanner'
import { BrandMark } from '../components/BrandMark'
import { ProtectedRoute, SessionLoading } from '../components/auth/ProtectedRoute'
import { Icon } from '../components/Icon'
import { useAuth } from '../hooks/useAuth'
import { cn } from '../lib/cn'
import { PATHS, ROUTES } from '../lib/routes'

export function SessionPage() {
  useEffect(() => {
    document.title = 'Session — Resumate'
  }, [])

  return (
    <ProtectedRoute>
      <SessionDashboard />
    </ProtectedRoute>
  )
}

function SessionDashboard() {
  const { user, logout, refreshSession } = useAuth()
  const navigate = useNavigate()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [actionMessage, setActionMessage] = useState<{
    message: string
    tone: 'success' | 'error'
  } | null>(null)

  if (!user) return <SessionLoading label="Loading your session..." />

  const handleRefresh = async () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    setActionMessage(null)

    const refreshed = await refreshSession()
    setActionMessage(
      refreshed
        ? { message: 'Session refreshed.', tone: 'success' }
        : { message: 'Session refresh failed. Please sign in again.', tone: 'error' },
    )
    setIsRefreshing(false)
  }

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    setActionMessage(null)

    await logout()
    setIsSigningOut(false)
    navigate(PATHS.login, { replace: true })
  }

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
          <a
            href={ROUTES.landing}
            className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            <BrandMark size={26} />
            <span className="font-headline text-title-md tracking-tight text-deep-evergreen font-bold">
              resumate
            </span>
          </a>
          <a
            href={ROUTES.profile}
            className="font-body text-body-sm font-medium text-secondary-text hover:text-deep-evergreen transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            Account settings
          </a>
          <a
            href={ROUTES.landing}
            className="font-body text-body-sm font-medium text-secondary-text hover:text-deep-evergreen transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            Back to home
          </a>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-page-margin md:px-gutter-xl py-section flex flex-col gap-gutter-lg">
        <AuthNoticeBanner />

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
            SESSION
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-evergreen text-balance">
            You are signed in, {user.full_name.split(' ')[0]}.
          </h1>
          <p className="font-body text-body-md text-secondary-text text-pretty">
            This page reads the authenticated user directly from the backend session. Use it to
            confirm login, session persistence, refresh, and logout work end to end.
          </p>
        </div>

        <section
          aria-labelledby="session-details-title"
          className="bg-pure-white border border-border-hairline rounded-lg shadow-paper p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-start gap-gutter-sm">
            <span className="w-10 h-10 rounded-full bg-soft-mint text-primary-teal inline-flex items-center justify-center shrink-0">
              <Icon name="account_circle" className="text-title-md" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 id="session-details-title" className="font-headline text-headline-sm text-deep-evergreen">
                Current user
              </h2>
              <p className="font-body text-body-sm text-secondary-text">
                Loaded from GET /users/me using the HttpOnly access cookie.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <SessionField label="Full name" value={user.full_name} />
            <SessionField label="Email" value={user.email} />
            <SessionField label="User ID" value={user.id} mono className="sm:col-span-2" />
          </dl>

          {actionMessage && (
            <div
              role={actionMessage.tone === 'error' ? 'alert' : 'status'}
              className={cn(
                'px-gutter-md py-2.5 rounded-md border font-body text-body-sm',
                actionMessage.tone === 'success'
                  ? 'bg-soft-mint border-primary-teal/40 text-on-soft-mint'
                  : 'bg-amber-container border-amber-accent/40 text-on-amber-container',
              )}
            >
              {actionMessage.message}
            </div>
          )}

          <div className="pt-gutter-md border-t border-border-hairline flex flex-col sm:flex-row gap-gutter-sm">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isSigningOut}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-md border border-primary-teal text-primary-teal font-body text-label-lg transition-colors hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-70"
            >
              {isRefreshing && (
                <Icon name="progress_activity" className="text-body-md animate-spin-slow" />
              )}
              {isRefreshing ? 'Refreshing...' : 'Refresh session'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isRefreshing || isSigningOut}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 disabled:opacity-70"
            >
              {isSigningOut && (
                <Icon name="progress_activity" className="text-body-md animate-spin-slow" />
              )}
              {isSigningOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </section>

        <p className="font-body text-body-sm text-secondary-text">
          Sign out revokes the refresh-token family and clears the auth cookies. An access cookie
          already issued may remain valid until its short expiry; it is not instantly revoked.
        </p>
      </main>
    </div>
  )
}

function SessionField({
  label,
  value,
  mono = false,
  className,
}: {
  label: string
  value: string
  mono?: boolean
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <dt className="font-mono text-label-sm uppercase tracking-wider text-secondary-text">
        {label}
      </dt>
      <dd
        className={cn(
          'font-body text-body-md text-main-text break-words',
          mono && 'font-mono text-body-sm',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
