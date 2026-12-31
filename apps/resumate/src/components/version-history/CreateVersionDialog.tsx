// Modal that creates a new version checkpoint for a resume.
import { useCallback, useState } from 'react'
import type { VersionDetail } from '../../lib/resumes/api'
import { versionsApi } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { Plus, Clock } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'
import { cn } from '../../lib/cn'

const MAX_SUMMARY_LENGTH = 500

export interface CreateVersionDialogProps {
  open: boolean
  onClose: () => void
  resumeId: string
  /** Called with the newly created version so the caller can refresh the timeline. */
  onCreated: (version: VersionDetail) => void
}

export function CreateVersionDialog({
  open,
  onClose,
  resumeId,
  onCreated,
}: CreateVersionDialogProps) {
  const { showToast } = useToast()
  const [changeSummary, setChangeSummary] = useState('')
  const [deduplicate, setDeduplicate] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)


  const resetForm = useCallback(() => {
    setChangeSummary('')
    setDeduplicate(true)
    setSubmitting(false)
    setError(null)
  }, [])

  const closeDialog = useCallback(() => {
    resetForm()
    onClose()
  }, [onClose, resetForm])

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      setError(null)

      if (changeSummary.length > MAX_SUMMARY_LENGTH) {
        setError(`Change summary must be ${MAX_SUMMARY_LENGTH} characters or fewer.`)
        return
      }

      setSubmitting(true)
      try {
        const version = await versionsApi.create(resumeId, {
          change_summary: changeSummary || undefined,
          deduplicate,
        })
        showToast({
          message: version.created ? 'Checkpoint created' : 'No changes — checkpoint already up to date',
        })
        onCreated(version)
        closeDialog()
      } catch (cause) {
        const message =
          cause instanceof ApiError
            ? cause.message
            : 'Could not create checkpoint. Please try again.'
        setError(message)
        showToast({ message })
      } finally {
        setSubmitting(false)
      }
    },
    [resumeId, changeSummary, deduplicate, showToast, onCreated, closeDialog],
  )

  return (
    <Dialog
      open={open}
      onClose={closeDialog}
      title="Create checkpoint"
      description="Saves a snapshot of this resume as a new version. Historical snapshots are immutable — restoring a version creates a new checkpoint rather than overwriting it."
    >
      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
        <div>
          <label
            htmlFor="version-change-summary"
            className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1"
          >
            Change summary
          </label>
          <textarea
            id="version-change-summary"
            value={changeSummary}
            onChange={(event) => setChangeSummary(event.target.value)}
            maxLength={MAX_SUMMARY_LENGTH}
            placeholder="What changed since the last version?"
            className={cn(
              'block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none transition-colors',
              error ? 'border-amber-accent' : '',
            )}
          />
          <p className="mt-1 text-[11px] text-secondary-text">
            {changeSummary.length}/{MAX_SUMMARY_LENGTH}
          </p>
        </div>

        <div className="flex items-start gap-2">
          <input
            id="version-deduplicate"
            type="checkbox"
            checked={deduplicate}
            onChange={(event) => setDeduplicate(event.target.checked)}
            className="mt-0.5 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
          />
          <label htmlFor="version-deduplicate" className="text-sm text-secondary-text">
            Skip creating a version if the resume is unchanged since the last checkpoint
          </label>
        </div>

        {error && (
          <p className="text-sm text-amber-accent" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={closeDialog}
            className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Clock className="h-3.5 w-3.5 animate-spin mr-2" aria-hidden="true" />
                Creating…
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-2" aria-hidden="true" />
                Create checkpoint
              </>
            )}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
