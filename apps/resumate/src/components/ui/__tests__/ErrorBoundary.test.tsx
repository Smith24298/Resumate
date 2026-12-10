import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '../ErrorBoundary'

function ThrowingComponent(): never {
  throw new Error('This is a boom with a stack trace')
}

describe('ErrorBoundary', () => {
  it('shows a clean user-facing message instead of a call stack when a child errors', () => {
    render(
      <ErrorBoundary>
        <ThrowingComponent />
      </ErrorBoundary>,
    )
    expect(screen.getByText(/Something went wrong/)).toBeInTheDocument()
    expect(screen.getByText(/Reload/)).toBeInTheDocument()
    // The raw stack/message must not be leaked to the user.
    expect(screen.queryByText(/This is a boom/)).not.toBeInTheDocument()
    expect(screen.queryByText(/at /)).not.toBeInTheDocument()
  })

  it('renders children normally when there is no error', () => {
    render(
      <ErrorBoundary>
        <span>hello world</span>
      </ErrorBoundary>,
    )
    expect(screen.getByText('hello world')).toBeInTheDocument()
  })
})
