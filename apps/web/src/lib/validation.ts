import type { LoginData, RegisterData } from './auth'

export type FieldErrors<T> = Partial<Record<keyof T, string>>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateRegister(data: RegisterData): FieldErrors<RegisterData> {
  const errors: FieldErrors<RegisterData> = {}
  const name = data.full_name.trim()

  if (name.length < 2 || name.length > 100) {
    errors.full_name = 'Enter a name between 2 and 100 characters.'
  }

  if (!EMAIL_PATTERN.test(data.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  const password = data.password
  if (password.length < 8 || password.length > 128) {
    errors.password = 'Use between 8 and 128 characters.'
  } else if (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    errors.password =
      'Include an uppercase letter, a lowercase letter, a number, and a symbol.'
  }

  return errors
}

export function validateLogin(data: LoginData): FieldErrors<LoginData> {
  const errors: FieldErrors<LoginData> = {}

  if (!EMAIL_PATTERN.test(data.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (data.password.length === 0) {
    errors.password = 'Enter your password.'
  }

  return errors
}
