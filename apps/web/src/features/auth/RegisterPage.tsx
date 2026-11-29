import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import type { RegisterData } from '../../lib/auth'
import { apiFieldErrors } from '../../lib/formErrors'
import { validateRegister, type FieldErrors } from '../../lib/validation'
import { Alert, FormField, SubmitButton, TextField } from './AuthForm'
import { AuthLayout } from './AuthLayout'
import { PasswordInput } from './PasswordInput'

const emptyForm: RegisterData = {
  full_name: '',
  email: '',
  password: '',
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState<RegisterData>(emptyForm)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<RegisterData>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function updateValue<K extends keyof RegisterData>(
    field: K,
    value: RegisterData[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    setFormError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const validationErrors = validateRegister(values)
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      return
    }

    setSubmitting(true)
    setFormError(null)
    setFieldErrors({})

    void (async () => {
      try {
        await register(values)
        setSubmitting(false)
        navigate('/login', {
          replace: true,
          state: { registered: true },
        })
      } catch (error: unknown) {
        setSubmitting(false)
        setFormError(
          error instanceof ApiError
            ? error.message
            : 'Unable to create your account. Please try again.',
        )
        setFieldErrors(
          apiFieldErrors<RegisterData>(error, [
            'full_name',
            'email',
            'password',
          ]),
        )
      }
    })()
  }

  const passwordDescribedBy = [
    'password-hint',
    ...(fieldErrors.password ? ['password-error'] : []),
  ].join(' ')

  return (
    <AuthLayout
      title="Create your account"
      description="Set up access to get started with Resumate."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {formError ? <Alert tone="error">{formError}</Alert> : null}

      <form className="auth-layout__form" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Full name"
          htmlFor="full_name"
          error={fieldErrors.full_name}
        >
          <TextField
            id="full_name"
            name="full_name"
            autoComplete="name"
            placeholder="Alex Morgan"
            value={values.full_name}
            onChange={(event) => updateValue('full_name', event.target.value)}
            invalid={Boolean(fieldErrors.full_name)}
            aria-describedby={
              fieldErrors.full_name ? 'full_name-error' : undefined
            }
            required
          />
        </FormField>

        <FormField label="Email" htmlFor="email" error={fieldErrors.email}>
          <TextField
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={(event) => updateValue('email', event.target.value)}
            invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'email-error' : undefined}
            required
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="password"
          error={fieldErrors.password}
          hint="At least 8 characters, with upper and lowercase letters, a number, and a symbol."
        >
          <PasswordInput
            id="password"
            value={values.password}
            onChange={(password) => updateValue('password', password)}
            invalid={Boolean(fieldErrors.password)}
            autoComplete="new-password"
            describedBy={passwordDescribedBy}
          />
        </FormField>

        <SubmitButton
          loading={submitting}
          idleLabel="Create account"
          busyLabel="Creating account…"
        />
      </form>
    </AuthLayout>
  )
}
