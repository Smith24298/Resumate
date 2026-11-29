import { AlertCircle, CheckCircle2 } from 'lucide-react'
import type { InputHTMLAttributes, ReactNode } from 'react'

interface FormFieldProps {
  label: string
  htmlFor: string
  error?: string
  hint?: string
  children: ReactNode
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: FormFieldProps) {
  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? (
        <p className="ui-hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="ui-error" id={`${htmlFor}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean
}

export function TextField({
  invalid = false,
  className = '',
  ...props
}: TextFieldProps) {
  return (
    <input
      {...props}
      className={`ui-input ${className}`.trim()}
      aria-invalid={invalid ? true : undefined}
    />
  )
}

interface AlertProps {
  tone: 'error' | 'success'
  children: ReactNode
}

export function Alert({ tone, children }: AlertProps) {
  const Icon = tone === 'error' ? AlertCircle : CheckCircle2

  return (
    <div
      className={`ui-alert ui-alert--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

interface SubmitButtonProps {
  loading: boolean
  idleLabel: string
  busyLabel: string
}

export function SubmitButton({
  loading,
  idleLabel,
  busyLabel,
}: SubmitButtonProps) {
  return (
    <button
      className="rm-button rm-button--primary rm-button--full"
      type="submit"
      disabled={loading}
      aria-busy={loading}
    >
      {loading ? <span className="ui-spinner" aria-hidden="true" /> : null}
      {loading ? busyLabel : idleLabel}
    </button>
  )
}
