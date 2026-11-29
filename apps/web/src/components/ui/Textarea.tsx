import type { TextareaHTMLAttributes } from 'react'

import './ui.css'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
}

export function Textarea({
  invalid = false,
  className = '',
  rows = 4,
  ...props
}: TextareaProps) {
  return (
    <textarea
      {...props}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={['ui-textarea', className].filter(Boolean).join(' ')}
    />
  )
}
