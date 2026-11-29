import type { ReactNode } from 'react'

import './ui.css'

type Tone = 'error' | 'success' | 'info'

interface AlertProps {
  tone?: Tone
  children: ReactNode
}

export function Alert({ tone = 'info', children }: AlertProps) {
  return (
    <div
      className={`ui-alert ui-alert--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}
