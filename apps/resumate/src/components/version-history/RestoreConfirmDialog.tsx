// Modal that confirms restoring a historical version. Restoration replaces the
// live resume content and creates a new immutable version — it never mutates
// the historical snapshot being restored.
import { useCallback, useState } from 'react'
import type { ResumeRecord, VersionDetail as VersionDetailDto } from '../../lib/resumes/api'
import { versionsApi, isNotFound } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'

export interface RestoreConfirmDialogProps {
  open: boolean
  onClose: () => void
  resumeId: string
  versionId: string
  versionNumber: number
  /** Current `updated_at` of the live resume, sent as `expected_updated_at` to detect stale restores. */
  expectedUpdatedAt: string
  /** Called with the restored resume and new version so the caller can refresh the editor and timeline. */
  onRestored: (resume: ResumeRecord, version: VersionDetailDto) => void
  /** Optional; invoked when a stale-conflict (409) occurs so the caller can refetch the timeline. */
  onRefresh?: () => void
}

export function RestoreConfirmDialog({
  open,
  onClose,
  resumeId,
  versionId,
  versionNumber,
  expectedUpdatedAt,
  onRestored,
  onRefresh,
}: RestoreConfirmDialogProps) {
  const { showToast } = useToast()
  const [changeSummary, setChangeSummary] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)

  const reset = useCallback(() => {
    setChangeSummary('')
    setSubmitting(false)
    setError(null)
    setConflict(false)
  }, [])

  const closeDialog = useCallback(() => {
    reset()
    onClose()
  }, [onClose, reset])

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      setError(null)
      setConflict(false)

      setSubmitting(true)
      try {
        const response = await versionsApi.restore(resumeId, versionId, {
          change_summary: changeSummary || undefined,
          expected_updated_at: expectedUpdatedAt,
        })
        showToast({ message: 'Resume restored' })
        onRestored(response.resume, response.version)
        closeDialog()
      } catch (cause) {
        if (isNotFound(cause)) {
          setError('This version no longer exists.')
          showToast({ message: 'This version no longer exists.' })
          return
        }
        if (cause instanceof ApiError && cause.status === 409) {
          // Stale conflict: the live resume changed since this version was taken.
          setConflict(true)
          setError(
            'This resume has been modified since this version was taken. Refresh the timeline and try again.',
          )
          showToast({ message: 'Resume changed since this version — please refresh.' })
          return
        }
        const message =
          cause instanceof ApiError
            ? cause.message
            : 'Could not restore this version. Please try again.'
        setError(message)
        showToast({ message })
      } finally {
        setSubmitting(false)
      }
    },
    [
      resumeId,
      versionId,
      expectedUpdatedAt,
      changeSummary,
      showToast,
      onRestored,
      closeDialog,
    ],
  )

  return (
    <Dialog
      open={open}
      onClose={closeDialog}
      title="Restore this version?"
      description={`Restoring version v${versionNumber} will replace the live resume content with this snapshot. The historical snapshot itself is never modified — restoration creates a new immutable version, so your history is preserved.`}
    >
      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
        <div className="flex items-start gap-2 rounded-md border border-border-hairline bg-amber-container/50 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-accent shrink-0" aria-hidden="true" />
          <div className="text-sm text-secondary-text">
            <p className="text-main-text">This cannot be undone directly.</p>
            <p className="mt-1 text-xs text-secondary-text">
              The live document will be overwritten by v{versionNumber}. A new
              version is created so the original snapshot stays intact.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="restore-change-summary"
            className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1"
          >
            Change summary (optional)
          </label>
          <textarea
            id="restore-change-summary"
            value={changeSummary}
            onChange={(event) => setChangeSummary(event.target.value)}
            maxLength={500}
            placeholder="Why are you restoring this version?"
            className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none transition-colors"
          />
        </div>

        {conflict && (
          <div className="rounded-md border border-amber-accent bg-amber-container/50 p-3">
            <div className="flex gap-2">
              <RefreshCw className="h-4 w-4 text-amber-accent shrink-0" aria-hidden="true" />
              <div className="text-sm text-secondary-text">
                <p className="text-main-text">{error ?? 'Resume changed since this version.'}</p>
                {onRefresh && (
                  <button
                    type="button"
                    onClick={() => {
                      onRefresh()
                      closeDialog()
                    }}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-primary-teal underline underline-offset-4 hover:text-secondary-teal focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-teal"
                  >
                    Refresh timeline
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {error && !conflict && (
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
                <RefreshCw className="h-3.5 w-3.5 animate-spin mr-2" aria-hidden="true" />
                Restoring…
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 mr-2" aria-hidden="true" />
                Restore version
              </>
            )}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
