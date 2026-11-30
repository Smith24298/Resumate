import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { useRepository } from '../../data/repositoryContextCore'
import type { ResumeSummary } from '../../data/repository'
import { PATHS } from '../../lib/routes'
import { editedLabel } from '../../lib/relativeTime'
import { ResumeActionsMenu } from './ResumeActionsMenu'

export interface ResumeRowProps {
  summary: ResumeSummary
  onChanged: () => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  onExport: (id: string) => void
}

export function ResumeRow({ summary, onChanged, onDuplicate, onDelete, onExport }: ResumeRowProps) {
  const { repository } = useRepository()
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(summary.title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const saveRename = async () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      setError('Title cannot be empty')
      return
    }
    setBusy(true)
    try {
      await repository.rename(summary.id, trimmed)
      setRenaming(false)
      setError(null)
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not rename resume')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex items-center gap-4 rounded-lg border border-border-hairline bg-pure-white px-4 py-3 transition-colors hover:border-primary-teal">
      <Link
        to={PATHS.resume(summary.id)}
        aria-label={`Open ${summary.title}`}
        className="absolute inset-0 z-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      />
      <div className="pointer-events-none relative z-[1] min-w-0 flex-1">
        {renaming ? (
          <form
            className="pointer-events-auto flex items-center gap-1"
            onSubmit={(event) => {
              event.preventDefault()
              void saveRename()
            }}
          >
            <input
              autoFocus
              aria-label={`Rename ${summary.title}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setRenaming(false)
                  setError(null)
                }
              }}
              className="w-full max-w-sm rounded border border-primary-teal px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            />
            <button
              type="submit"
              disabled={busy}
              aria-label="Save rename"
              className="rounded p-1 text-primary-teal hover:bg-soft-mint"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenaming(false)
                setError(null)
              }}
              aria-label="Cancel rename"
              className="rounded p-1 text-secondary-text hover:bg-soft-mint"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {error && <span className="text-xs text-red-700">{error}</span>}
          </form>
        ) : (
          <>
            <h3 className="truncate font-headline text-sm font-semibold text-deep-evergreen">
              {summary.title}
            </h3>
            <p className="mt-0.5 text-xs text-secondary-text">
              Edited {editedLabel(summary.updatedAt)} · {summary.sectionCount} section
              {summary.sectionCount === 1 ? '' : 's'}
            </p>
          </>
        )}
      </div>
      <span className="pointer-events-none relative z-[1] hidden rounded-full bg-soft-mint px-2 py-0.5 text-[11px] font-medium capitalize text-primary-teal sm:inline">
        {summary.templateId}
      </span>
      <div className="pointer-events-auto relative z-20">
        <ResumeActionsMenu
          summary={summary}
          onRename={() => {
            setDraft(summary.title)
            setRenaming(true)
          }}
          onDuplicate={() => onDuplicate(summary.id)}
          onDelete={() => onDelete(summary.id)}
          onExport={() => onExport(summary.id)}
        />
      </div>
    </div>
  )
}
