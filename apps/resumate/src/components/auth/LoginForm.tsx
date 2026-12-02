import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { ApiError } from '../../lib/apiClient'
import { PATHS } from '../../lib/routes'
import { validateLogin, type AuthFieldErrors } from '../../lib/auth/validation'
import { cn } from '../../lib/cn'
import { Icon } from '../Icon'

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-md bg-pure-white border border-border-hairline text-main-text font-body text-body-md placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none transition-colors disabled:opacity-70'

export function LoginForm() {
  const { login, status, clearNotice } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (status === 'authenticated') navigate(PATHS.dashboard, { replace: true })
  }, [status, navigate])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return

    clearNotice()
    const clientErrors = validateLogin({ email, password })
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setFormError('Please review the highlighted fields.')
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsSubmitting(true)

    try {
      await login({ email, password })
      navigate(PATHS.dashboard, { replace: true })
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null
      setFormError(apiError?.message ?? 'Unable to sign in. Please try again.')
      setFieldErrors({
        email: apiError?.fieldErrors.email,
        password: apiError?.fieldErrors.password,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
          WORKSPACE ACCESS
        </span>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-evergreen text-balance">
          Welcome back to your documents.
        </h1>
        <p className="font-body text-body-md text-secondary-text text-pretty">
          Sign in to continue editing your resumes, cover letters, and role comparisons.
        </p>
      </div>

      <div
        id="login-error-banner"
        role="alert"
        className={cn(
          'p-gutter-md rounded-md bg-amber-container border border-amber-accent/40 text-on-amber-container flex items-start gap-2.5',
          formError ? '' : 'hidden',
        )}
      >
        <Icon name="error" className="text-title-md text-amber-accent shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-label-md font-semibold">Unable to sign in</span>
          <span className="font-body text-body-sm">{formError}</span>
        </div>
      </div>

      <form id="login-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="font-body text-label-md text-deep-evergreen">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }))
            }}
            className={cn(INPUT_CLASS, fieldErrors.email && 'border-amber-accent')}
          />
          <p
            id="login-email-error"
            className={cn(
              'font-body text-body-sm text-on-amber-container bg-amber-container px-2.5 py-1 rounded-sm',
              fieldErrors.email ? '' : 'hidden',
            )}
          >
            {fieldErrors.email}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-password" className="font-body text-label-md text-deep-evergreen">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              onChange={(event) => {
                setPassword(event.target.value)
                if (fieldErrors.password) {
                  setFieldErrors((current) => ({ ...current, password: undefined }))
                }
              }}
              className={cn(INPUT_CLASS, 'pl-3.5 pr-11', fieldErrors.password && 'border-amber-accent')}
            />
            <button
              type="button"
              id="toggle-login-password"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-sm inline-flex items-center justify-center text-secondary-text hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-title-md" />
            </button>
          </div>
          <p
            id="login-password-error"
            className={cn(
              'font-body text-body-sm text-on-amber-container bg-amber-container px-2.5 py-1 rounded-sm',
              fieldErrors.password ? '' : 'hidden',
            )}
          >
            {fieldErrors.password}
          </p>
        </div>

        <button
          id="login-submit-btn"
          type="submit"
          disabled={isSubmitting}
          className="mt-2 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 focus-visible:ring-offset-warm-off-white disabled:opacity-80"
        >
          {isSubmitting && (
            <Icon name="progress_activity" className="text-title-md animate-spin-slow" />
          )}
          <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
        </button>
      </form>

      <div className="pt-gutter-md border-t border-border-hairline flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-secondary-text">New to Resumate?</span>
        <Link
          to={PATHS.register}
          className="font-body text-body-sm font-semibold text-primary-teal hover:text-secondary-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
        >
          Create an account
        </Link>
      </div>
    </>
  )
}
