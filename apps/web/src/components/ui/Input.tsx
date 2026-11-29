import type { InputHTMLAttributes } from 'react'

import './ui.css'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

export function Input({
  invalid = false,
  className = '',
  ...props
}: InputProps) {
  return (
    <input
      {...props}
      aria-invalid={invalid || undefined}
      className={['ui-input', className].filter(Boolean).join(' ')}
    />
  )
}
