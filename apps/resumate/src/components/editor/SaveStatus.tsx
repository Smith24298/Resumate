
import { AlertCircle, Check, LoaderCircle } from 'lucide-react'
import { useDocumentStore } from '../../store/documentStore'
import { cn } from '../../lib/cn'

export function SaveStatus({ className }: { className?: string }) {
  const saveStatus = useDocumentStore((state) => state.saveStatus)
  const error = useDocumentStore((state) => state.error)
  const retrySave = useDocumentStore((state) => state.retrySave)

  return (
    <div
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center',
        className,
      )}
    >
      {saveStatus === 'error' ? (
        <button
          type="button"
          onClick={() => void retrySave()}
          title={`${error ?? 'Save failed'} — Click to retry`}
          aria-label="Save failed. Click to retry."
          className="flex h-8 w-8 items-center justify-center rounded text-red-600 hover:bg-red-50"
        >
          <AlertCircle className="h-4 w-4" />
        </button>
      ) : saveStatus === 'saving' ? (
        <LoaderCircle
          className="h-4 w-4 animate-spin text-secondary-text"
          role="status"
          aria-label="Saving"
        />
      ) : saveStatus === 'saved' ? (
        <Check
          className="h-4 w-4 text-primary-teal"
          role="status"
          aria-label="Saved"
        />
      ) : null}
    </div>
  )
}
