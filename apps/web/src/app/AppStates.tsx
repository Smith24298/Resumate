import { AlertCircle, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Brand } from '../components/Brand'

export function LoadingScreen({ label = 'Loading Resumate' }: { label?: string }) {
  return (
    <div className="app-state" role="status" aria-live="polite">
      <Brand />
      <span className="ui-spinner" aria-hidden="true" />
      <p className="app-state__message">{label}</p>
    </div>
  )
}

interface ErrorScreenProps {
  message: string | null
  onRetry?: () => void
}

export function ErrorScreen({ message, onRetry }: ErrorScreenProps) {
  return (
    <div className="app-state">
      <Brand />
      <div className="ui-alert ui-alert--error" role="alert">
        <AlertCircle size={16} aria-hidden="true" />
        <span>
          {message ?? 'Resumate could not load. Please try again.'}
        </span>
      </div>
      {onRetry ? (
        <button
          className="rm-button rm-button--primary"
          type="button"
          onClick={onRetry}
        >
          Try again
        </button>
      ) : null}
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="app-state">
      <Brand />
      <h1>Page not found</h1>
      <p className="app-state__message">
        The page you requested does not exist or is no longer available.
      </p>
      <Link className="rm-button rm-button--secondary" to="/">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to home
      </Link>
    </div>
  )
}
