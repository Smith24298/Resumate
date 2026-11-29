import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { FormField } from '../../components/ui/FormField'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import type { RegisterData } from '../../lib/auth'
import { apiFieldErrors } from '../../lib/formErrors'
import { validateRegister, type FieldErrors } from '../../lib/validation'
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

  return (
    <AuthLayout
      title="Create your account"
      description="Create your account with the existing Resumate authentication service."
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
          <Input
            id="full_name"
            name="full_name"
            autoComplete="name"
            placeholder="Alex Morgan"
            value={values.full_name}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                full_name: event.target.value,
              }))
            }
            invalid={Boolean(fieldErrors.full_name)}
            aria-describedby={
              fieldErrors.full_name ? 'full_name-error' : undefined
            }
            required
          />
        </FormField>

        <FormField label="Email" htmlFor="email" error={fieldErrors.email}>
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
          hint="At least 8 characters, including upper and lowercase letters, a number, and a symbol."
        >
          <PasswordInput
            id="password"
            value={values.password}
            onChange={(password) =>
              setValues((current) => ({ ...current, password }))
            }
            invalid={Boolean(fieldErrors.password)}
            autoComplete="new-password"
            describedBy={fieldErrors.password ? 'password-error' : undefined}
          />
        </FormField>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  )
}
