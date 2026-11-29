import type { ReactNode } from 'react'

import './ui.css'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="ui-empty">
      {icon ? <div className="ui-empty__icon">{icon}</div> : null}
      <h2 className="ui-empty__title">{title}</h2>
      <p className="ui-empty__description">{description}</p>
      {action ? <div className="ui-empty__action">{action}</div> : null}
    </div>
  )
}
