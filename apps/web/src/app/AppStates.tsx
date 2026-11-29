import { AlertCircle, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '../components/ui/Button'
import { Logo } from '../components/ui/Logo'
import { Alert } from '../components/ui/Alert'

export function LoadingScreen({ label = 'Loading Resumate' }: { label?: string }) {
  return (
    <div className="app-state" role="status" aria-live="polite">
      <Logo />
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
      <Logo />
      <Alert tone="error">
        <AlertCircle size={16} aria-hidden="true" />{' '}
        {message ?? 'Resumate could not load. Please try again.'}
      </Alert>
      {onRetry ? <Button onClick={onRetry}>Try again</Button> : null}
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="app-state">
      <Logo />
      <h1>Page not found</h1>
      <p className="app-state__message">
        The page you requested does not exist or is no longer available.
      </p>
      <Link to="/">
        <Button variant="secondary">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to dashboard
        </Button>
      </Link>
    </div>
  )
}
