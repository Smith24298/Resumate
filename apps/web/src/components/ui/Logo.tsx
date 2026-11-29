import { FileText } from 'lucide-react'

import './ui.css'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="ui-logo">
      <span className="ui-logo__mark">
        <FileText size={18} aria-hidden="true" />
      </span>
      {compact ? null : <span className="ui-logo__text">Resumate</span>}
    </span>
  )
}
