import { useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import { useRepository } from '../../data/repositoryContextCore'
import { useDocumentStore } from '../../store/documentStore'
import { cn } from '../../lib/cn'

export interface TitleInputProps {
  resumeId: string
  title: string
}

export function TitleInput({ resumeId, title }: TitleInputProps) {
  const { repository } = useRepository()
  const setDocumentTitle = useDocumentStore((state) => state.setDocumentTitle)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startEditing = () => {
    setDraft(title)
    setError(null)
    setEditing(true)
  }

  const cancel = () => {
    setEditing(false)
    setError(null)
  }

  const submit = async () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      setError('Title cannot be empty')
      return
    }
    if (trimmed === title) {
      cancel()
      return
    }

    setBusy(true)
    try {
      await repository.rename(resumeId, trimmed)
      setDocumentTitle(trimmed)
      setEditing(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not rename this resume')
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <form
        className="flex min-w-0 items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <input
          autoFocus
          aria-label="Resume title"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') cancel()
          }}
          className="min-w-0 rounded border border-primary-teal bg-pure-white px-2 py-1 text-sm text-main-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        />
        <button
          type="submit"
          disabled={busy}
          aria-label="Save title"
          className="rounded p-1 text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={cancel}
          aria-label="Cancel rename"
          className="rounded p-1 text-secondary-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        {error && <span className="text-xs text-red-700">{error}</span>}
      </form>
    )
  }

  return (
    <button
      type="button"
      onClick={startEditing}
      aria-label={`Rename ${title}`}
      className={cn(
        'group inline-flex min-w-0 items-center gap-1.5 rounded px-1.5 py-1 text-sm font-medium text-main-text',
        'hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
      )}
    >
      <span className="max-w-[18rem] truncate">{title}</span>
      <Pencil className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
    </button>
  )
}
