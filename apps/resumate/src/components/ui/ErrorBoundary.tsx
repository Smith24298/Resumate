import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { RotateCw } from 'lucide-react'

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
}

export interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

/**
 * Catches unexpected JavaScript/React errors in its subtree and shows a clean,
 * user-facing message instead of a call stack. The full error is logged to the
 * console in development so developers can still debug, but users never see a
 * stack trace.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(_error: Error): ErrorBoundaryState {
    void _error
    return { hasError: true, error: null, errorInfo: null }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo })
    // Log the full stack for developers, but never render it to the user.
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary] caught an unexpected error:', error, errorInfo)
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
          <div className="rounded-xl border border-border-hairline bg-pure-white p-8 shadow-paper">
            <p className="font-headline text-lg text-deep-evergreen mb-2">Something went wrong</p>
            <p className="mt-2 max-w-md text-sm text-secondary-text">
              We ran into an unexpected problem. Your work has been kept in its last working state.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-md border border-primary-teal px-3 py-2 text-sm font-medium text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <RotateCw className="w-3.5 h-3.5" /> Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
