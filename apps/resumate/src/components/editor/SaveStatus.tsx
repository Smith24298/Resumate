import { AlertCircle, Check, LoaderCircle } from 'lucide-react'
import { useDocumentStore } from '../../store/documentStore'
import { savedLabel } from '../../lib/relativeTime'
import { cn } from '../../lib/cn'

export function SaveStatus({ className }: { className?: string }) {
  const saveStatus = useDocumentStore((state) => state.saveStatus)
  const lastSavedAt = useDocumentStore((state) => state.lastSavedAt)
  const error = useDocumentStore((state) => state.error)
  const retrySave = useDocumentStore((state) => state.retrySave)

  if (saveStatus === 'error') {
    return (
      <button
        type="button"
        onClick={() => void retrySave()}
        title={error ?? 'Save failed'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400',
          className,
        )}
      >
        <AlertCircle className="h-3.5 w-3.5" />
        Save failed - Retry
      </button>
    )
  }

  const content =
    saveStatus === 'saving' ? (
      <>
        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
        Saving...
      </>
    ) : saveStatus === 'dirty' ? (
      <>
        <span className="h-1.5 w-1.5 rounded-full bg-amber-accent" aria-hidden="true" />
        Unsaved changes
      </>
    ) : lastSavedAt ? (
      <>
        <Check className="h-3.5 w-3.5 text-primary-teal" />
        {savedLabel(lastSavedAt)}
      </>
    ) : (
      'Not saved yet'
    )

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-xs text-secondary-text', className)}
      role="status"
      aria-live="polite"
    >
      {content}
    </span>
  )
}
