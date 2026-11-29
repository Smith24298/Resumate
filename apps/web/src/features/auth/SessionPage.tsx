import { ArrowLeft, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Brand } from '../../components/Brand'
import { useAuth } from '../../context/authContext'
import './auth.css'

export function SessionPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)

  async function handleSignOut() {
    if (submitting) return

    setSubmitting(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign out.'
      navigate('/login', { replace: true, state: { logoutError: message } })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="session-page">
      <div className="session-page__inner">
        <Brand className="session-page__brand" />

        <div className="session-page__card auth-card">
          <span className="session-page__tag">Temporary placeholder</span>
          <div className="session-page__heading">
            <h1>You’re signed in</h1>
            <p>
              This page exists only to complete authentication checks. Product
              features are not part of Phase 1.
            </p>
          </div>

          <dl className="session-page__identity">
            <div>
              <dt>Name</dt>
              <dd>{user?.full_name ?? 'Signed-in user'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email ?? '—'}</dd>
            </div>
          </dl>

          <button
            className="rm-button rm-button--secondary rm-button--full"
            type="button"
            disabled={submitting}
            aria-busy={submitting}
            onClick={() => void handleSignOut()}
          >
            {submitting ? (
              <span className="ui-spinner" aria-hidden="true" />
            ) : (
              <LogOut size={16} aria-hidden="true" />
            )}
            {submitting ? 'Signing out…' : 'Sign out'}
          </button>

          <Link className="session-page__back" to="/">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </main>
  )
}
