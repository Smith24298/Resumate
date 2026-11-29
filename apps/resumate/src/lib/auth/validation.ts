export type AuthFieldErrors = Partial<
  Record<'full_name' | 'email' | 'password' | 'confirmPassword', string>
>

// Mirrors the backend Email constraint so users see errors before submission.
const EMAIL_PATTERN =
  /^[A-Za-z0-9_%+-]+(?:\.[A-Za-z0-9_%+-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/

export function validateEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

export function validateRegistration(values: {
  full_name: string
  email: string
  password: string
  confirmPassword: string
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {}
  const name = values.full_name.trim()

  if (name.length < 2 || name.length > 100) {
    errors.full_name = 'Enter a name between 2 and 100 characters.'
  }

  if (!validateEmail(values.email)) {
    errors.email = 'Enter a valid email address.'
  }

  const password = values.password
  if (password.length < 8 || password.length > 128) {
    errors.password = 'Password must be between 8 and 128 characters.'
  } else if (!/[a-z]/.test(password)) {
    errors.password = 'Password must contain a lowercase letter.'
  } else if (!/[A-Z]/.test(password)) {
    errors.password = 'Password must contain an uppercase letter.'
  } else if (!/[0-9]/.test(password)) {
    errors.password = 'Password must contain a digit.'
  } else if (!/[^A-Za-z0-9]/.test(password)) {
    errors.password = 'Password must contain a special character.'
  }

  if (values.confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}

export function validateLogin(values: {
  email: string
  password: string
}): AuthFieldErrors {
  const errors: AuthFieldErrors = {}

  if (!validateEmail(values.email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (values.password.length === 0 || values.password.length > 128) {
    errors.password = 'Enter your password.'
  }

  return errors
}
