import { ApiError } from './api'
import type { FieldErrors } from './validation'

/** Keep only field errors that belong to fields rendered by the current form. */
export function apiFieldErrors<T extends object>(
  error: unknown,
  allowed: readonly (keyof T)[],
): FieldErrors<T> {
  const errors: FieldErrors<T> = {}

  if (!(error instanceof ApiError)) return errors

  for (const item of error.fieldErrors) {
    const field = item.field as keyof T
    if (allowed.includes(field) && errors[field] === undefined) {
      errors[field] = item.message
    }
  }

  return errors
}
