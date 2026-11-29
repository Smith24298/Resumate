import { FileText } from 'lucide-react'
import { Link } from 'react-router-dom'

interface BrandProps {
  className?: string
  showLabel?: boolean
}

export function Brand({ className = '', showLabel = true }: BrandProps) {
  return (
    <Link
      className={`rm-brand ${className}`.trim()}
      to="/"
      aria-label="Resumate home"
    >
      <span className="rm-brand__mark" aria-hidden="true">
        <FileText size={14} color="white" />
      </span>
      {showLabel ? <span>Resumate</span> : null}
    </Link>
  )
}
