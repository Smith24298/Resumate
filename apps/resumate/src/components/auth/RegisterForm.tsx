import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { ApiError } from '../../lib/apiClient'
import { validateRegistration, type AuthFieldErrors } from '../../lib/auth/validation'
import { PATHS } from '../../lib/routes'
import { cn } from '../../lib/cn'
import { Icon } from '../Icon'

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-md bg-pure-white border border-border-hairline text-main-text font-body text-body-md placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none transition-colors disabled:opacity-70'

const ERROR_TEXT_CLASS =
  'font-body text-body-sm text-on-amber-container bg-amber-container px-2.5 py-1 rounded-sm'

export function RegisterForm() {
  const { register: registerAccount, status, showNotice, clearNotice } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState({ password: false, confirm: false })
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (status === 'authenticated') navigate(PATHS.dashboard, { replace: true })
  }, [status, navigate])

  const requirements = {
    length: password.length >= 8 && password.length <= 128,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return

    clearNotice()
    const clientErrors = validateRegistration({ full_name: fullName, email, password, confirmPassword })
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setFormError('Please review the highlighted fields.')
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsSubmitting(true)

    try {
      await registerAccount({
        full_name: fullName.trim(),
        email,
        password,
      })

      setPassword('')
      setConfirmPassword('')
      showNotice({
        message: 'Account created and signed in.',
        tone: 'success',
      })
      navigate(PATHS.dashboard, { replace: true })
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null
      setFormError(apiError?.message ?? 'Unable to create your account. Please try again.')
      setFieldErrors({
        full_name: apiError?.fieldErrors.full_name,
        email: apiError?.fieldErrors.email,
        password: apiError?.fieldErrors.password,
        confirmPassword: apiError?.fieldErrors.confirmPassword,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const toggleVisibility = (field: 'password' | 'confirm') => {
    setShowPassword((current) => ({ ...current, [field]: !current[field] }))
  }

  const updateField = (
    field: keyof AuthFieldErrors,
    value: string,
    setter: (value: string) => void,
  ) => {
    setter(value)
    if (fieldErrors[field]) {
      setFieldErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
          GET STARTED
        </span>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-evergreen text-balance">
          Start shaping your story.
        </h1>
        <p className="font-body text-body-md text-secondary-text text-pretty">
          Create a Resumate workspace to draft, refine, and organize your professional documents.
        </p>
      </div>

      <div
        id="reg-error-banner"
        role="alert"
        className={cn(
          'p-gutter-md rounded-md bg-amber-container border border-amber-accent/40 text-on-amber-container flex items-start gap-2.5',
          formError ? '' : 'hidden',
        )}
      >
        <Icon name="error" className="text-title-md text-amber-accent shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-label-md font-semibold">
            Please review the highlighted fields
          </span>
          <span className="font-body text-body-sm">{formError}</span>
        </div>
      </div>

      <form id="register-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-name" className="font-body text-label-md text-deep-evergreen">
            Full name
          </label>
          <input
            id="reg-name"
            name="full_name"
            type="text"
            autoComplete="name"
            placeholder="Alex Morgan"
            value={fullName}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.full_name)}
            aria-describedby={fieldErrors.full_name ? 'reg-name-error' : undefined}
            onChange={(event) => updateField('full_name', event.target.value, setFullName)}
            className={cn(INPUT_CLASS, fieldErrors.full_name && 'border-amber-accent')}
          />
          <p id="reg-name-error" className={cn(ERROR_TEXT_CLASS, fieldErrors.full_name ? '' : 'hidden')}>
            {fieldErrors.full_name}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-email" className="font-body text-label-md text-deep-evergreen">
            Email address
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
            onChange={(event) => updateField('email', event.target.value, setEmail)}
            className={cn(INPUT_CLASS, fieldErrors.email && 'border-amber-accent')}
          />
          <p id="reg-email-error" className={cn(ERROR_TEXT_CLASS, fieldErrors.email ? '' : 'hidden')}>
            {fieldErrors.email}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-password" className="font-body text-label-md text-deep-evergreen">
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              name="password"
              type={showPassword.password ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a password"
              value={password}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'reg-password-error' : undefined}
              onChange={(event) => updateField('password', event.target.value, setPassword)}
              className={cn(INPUT_CLASS, 'pl-3.5 pr-11', fieldErrors.password && 'border-amber-accent')}
            />
            <button
              type="button"
              data-toggle-target="reg-password"
              aria-label={showPassword.password ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword.password}
              onClick={() => toggleVisibility('password')}
              className="pw-toggle-btn absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-sm inline-flex items-center justify-center text-secondary-text hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <Icon
                name={showPassword.password ? 'visibility_off' : 'visibility'}
                className="text-title-md"
              />
            </button>
          </div>
          <p
            id="reg-password-error"
            className={cn(ERROR_TEXT_CLASS, fieldErrors.password ? '' : 'hidden')}
          >
            {fieldErrors.password}
          </p>

          <ul
            id="pw-requirements"
            className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-body text-label-sm text-secondary-text"
          >
            <Requirement met={requirements.length} label="8-128 characters" />
            <Requirement met={requirements.lowercase} label="1 lowercase" />
            <Requirement met={requirements.uppercase} label="1 uppercase" />
            <Requirement met={requirements.number} label="1 number" />
            <Requirement met={requirements.special} label="1 special character" />
          </ul>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-confirm" className="font-body text-label-md text-deep-evergreen">
            Confirm password
          </label>
          <div className="relative">
            <input
              id="reg-confirm"
              name="confirmPassword"
              type={showPassword.confirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'reg-confirm-error' : undefined}
              onChange={(event) =>
                updateField('confirmPassword', event.target.value, setConfirmPassword)
              }
              className={cn(INPUT_CLASS, 'pl-3.5 pr-11', fieldErrors.confirmPassword && 'border-amber-accent')}
            />
            <button
              type="button"
              data-toggle-target="reg-confirm"
              aria-label={showPassword.confirm ? 'Hide confirm password' : 'Show confirm password'}
              aria-pressed={showPassword.confirm}
              onClick={() => toggleVisibility('confirm')}
              className="pw-toggle-btn absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-sm inline-flex items-center justify-center text-secondary-text hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <Icon
                name={showPassword.confirm ? 'visibility_off' : 'visibility'}
                className="text-title-md"
              />
            </button>
          </div>
          <p
            id="reg-confirm-error"
            className={cn(ERROR_TEXT_CLASS, fieldErrors.confirmPassword ? '' : 'hidden')}
          >
            {fieldErrors.confirmPassword}
          </p>
        </div>

        <button
          id="reg-submit-btn"
          type="submit"
          disabled={isSubmitting}
          className="mt-2 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 focus-visible:ring-offset-warm-off-white disabled:opacity-80"
        >
          {isSubmitting && (
            <Icon name="progress_activity" className="text-title-md animate-spin-slow" />
          )}
          <span>{isSubmitting ? 'Creating account...' : 'Create account'}</span>
        </button>
      </form>

      <div className="pt-gutter-md border-t border-border-hairline flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-secondary-text">Already have an account?</span>
        <Link
          to={PATHS.login}
          className="font-body text-body-sm font-semibold text-primary-teal hover:text-secondary-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
        >
          Sign in
        </Link>
      </div>
    </>
  )
}

function Requirement({ met, label }: { met: boolean; label: string }) {
  return (
    <li
      className={cn(
        'inline-flex items-center gap-1',
        met ? 'text-primary-teal' : 'text-secondary-text',
      )}
    >
      <Icon name={met ? 'check_circle' : 'radio_button_unchecked'} className="text-body-sm" />
      <span>{label}</span>
    </li>
  )
}
