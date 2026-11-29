import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { FormField } from '../../components/ui/FormField'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import { apiFieldErrors } from '../../lib/formErrors'
import type { LoginData } from '../../lib/auth'
import { validateLogin, type FieldErrors } from '../../lib/validation'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'

interface LoginState {
  from?: string
  registered?: boolean
  logoutError?: string
}

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as LoginState
  const redirect =
    typeof state.from === 'string' && state.from.startsWith('/')
      ? state.from
      : '/'

  const [values, setValues] = useState<LoginData>({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<LoginData>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const validationErrors = validateLogin(values)
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      return
    }

    setSubmitting(true)
    setFormError(null)
    setFieldErrors({})

    void (async () => {
      try {
        await signIn(values)
        setSubmitting(false)
        navigate(redirect, { replace: true })
      } catch (error: unknown) {
        setSubmitting(false)
        setFormError(
          error instanceof ApiError
            ? error.message
            : 'Unable to sign in. Please try again.',
        )
        setFieldErrors(apiFieldErrors<LoginData>(error, ['email', 'password']))
      }
    })()
  }

  return (
    <AuthLayout
      title="Sign in to Resumate"
      description="Access your workspace and continue where you left off."
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <div className="auth-layout__notices">
        {state.registered ? (
          <Alert tone="success">Account created. Sign in to continue.</Alert>
        ) : null}
        {state.logoutError ? (
          <Alert tone="error">{state.logoutError}</Alert>
        ) : null}
        {formError ? <Alert tone="error">{formError}</Alert> : null}
      </div>

      <form className="auth-layout__form" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Email"
          htmlFor="email"
          error={fieldErrors.email}
        >
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={(event) =>
              setValues((current) => ({ ...current, email: event.target.value }))
            }
            invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            required
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="password"
          error={fieldErrors.password}
        >
          <PasswordInput
            id="password"
            value={values.password}
            onChange={(password) =>
              setValues((current) => ({ ...current, password }))
            }
            invalid={Boolean(fieldErrors.password)}
            autoComplete="current-password"
            describedBy={fieldErrors.password ? 'password-error' : undefined}
          />
        </FormField>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  )
}
