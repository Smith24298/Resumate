import { X } from 'lucide-react'
import type { ToastItem } from './toastContext'

export interface ToastProps {
  toast: ToastItem
  onDismiss: (id: string) => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <div className="pointer-events-auto flex min-w-[260px] max-w-md items-center gap-4 rounded-lg border border-border-hairline bg-pure-white px-4 py-3 shadow-paper">
      <span className="flex-1 text-sm text-main-text" role="status">
        {toast.message}
      </span>
      {toast.actionLabel && (
        <button
          type="button"
          className="rounded px-1.5 py-1 text-sm font-semibold text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          onClick={() => {
            toast.onAction?.()
            onDismiss(toast.id)
          }}
        >
          {toast.actionLabel}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss notification"
        className="rounded p-1 text-secondary-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        onClick={() => onDismiss(toast.id)}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
