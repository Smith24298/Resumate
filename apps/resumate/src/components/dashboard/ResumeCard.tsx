import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { useRepository } from '../../data/repositoryContextCore'
import type { ResumeSummary } from '../../data/repository'
import { PATHS } from '../../lib/routes'
import { editedLabel } from '../../lib/relativeTime'
import { ResumeActionsMenu } from './ResumeActionsMenu'
import { ResumeThumbnail } from './ResumeThumbnail'

export interface ResumeCardProps {
  summary: ResumeSummary
  onChanged: () => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  onExport: (id: string) => void
}

export function ResumeCard({ summary, onChanged, onDuplicate, onDelete, onExport }: ResumeCardProps) {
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
    <article className="group relative rounded-lg border border-border-hairline bg-pure-white transition-all hover:-translate-y-0.5 hover:border-primary-teal">
      <Link
        to={PATHS.resume(summary.id)}
        aria-label={`Open ${summary.title}`}
        className="absolute inset-0 z-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      />

      <div className="pointer-events-none relative z-[1] p-3">
        <ResumeThumbnail id={summary.id} />
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-headline text-base font-semibold text-deep-evergreen">
              {summary.title}
            </h3>
            <p className="mt-0.5 text-xs text-secondary-text">Edited {editedLabel(summary.updatedAt)}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-soft-mint px-2 py-0.5 text-[11px] font-medium capitalize text-primary-teal">
            {summary.templateId}
          </span>
          <span className="text-[11px] text-secondary-text">
            {summary.sectionCount} section{summary.sectionCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      <div className="absolute right-2 top-2 z-20">
        {renaming ? (
          <form
            className="pointer-events-auto flex items-center gap-1 rounded-md border border-border-hairline bg-pure-white p-1 shadow-paper"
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
              className="w-36 rounded border border-primary-teal px-1.5 py-1 text-xs text-main-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            />
            <button
              type="submit"
              disabled={busy}
              aria-label="Save rename"
              className="rounded p-1 text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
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
              className="rounded p-1 text-secondary-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {error && <span className="max-w-40 text-[10px] text-red-700">{error}</span>}
          </form>
        ) : (
          <div className="pointer-events-auto rounded-md bg-pure-white/90">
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
        )}
      </div>
    </article>
  )
}
