// Dialog for creating a new share link. Lets the owner pick a role, optional
// label, expiration, and pinned version.
import { useCallback, useState } from 'react'
import { shareApi } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { Clock, ShieldAlert, Copy, Share2 } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'

const DEFAULT_EXPIRY_HOURS = 24 * 7 // 7 days

export interface ShareDialogProps {
  open: boolean
  onClose: () => void
  resumeId: string
  onCreated: () => void
}

const ROLE_OPTIONS = [
  { value: 'reader', label: 'Reader — can view only' },
  { value: 'reviewer', label: 'Reviewer — can comment and suggest changes' },
]

export function ShareDialog({
  open,
  onClose,
  resumeId,
  onCreated,
}: ShareDialogProps) {
  const { showToast } = useToast()
  const [label, setLabel] = useState('')
  const [role, setRole] = useState<'reader' | 'reviewer'>('reader')
  const [expiresInHours, setExpiresInHours] = useState(DEFAULT_EXPIRY_HOURS)
  const [allowDownloadPdf, setAllowDownloadPdf] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdLink, setCreatedLink] = useState<string | null>(null)

  const resetForm = useCallback(() => {
    setLabel('')
    setRole('reader')
    setExpiresInHours(DEFAULT_EXPIRY_HOURS)
    setAllowDownloadPdf(false)
    setSubmitting(false)
    setError(null)
    setCreatedLink(null)
  }, [])

  const closeDialog = useCallback(() => {
    resetForm()
    onClose()
  }, [onClose, resetForm])

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      setError(null)
      setSubmitting(true)

      const payload: Parameters<typeof shareApi.create>[1] = {
        role,
        label: label.trim() || undefined,
        expires_in_hours: expiresInHours,
        allow_download_pdf: allowDownloadPdf,
      }

      try {
        const created = await shareApi.create(resumeId, payload)
        setCreatedLink(created.share_path || `/share/${created.token}`)
        showToast({ message: 'Share link created.' })
        onCreated()
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not create share link.'
        setError(message)
        showToast({ message })
      } finally {
        setSubmitting(false)
      }
    },
    [resumeId, role, label, expiresInHours, allowDownloadPdf, showToast, onCreated],
  )

  const copyLink = useCallback(() => {
    if (!createdLink) return
    navigator.clipboard.writeText(createdLink).then(() => {
      showToast({ message: 'Link copied to clipboard.' })
    })
  }, [createdLink, showToast])

  const roleLabel = ROLE_OPTIONS.find((o) => o.value === role)?.label || ''

  return (
    <Dialog
      open={open}
      onClose={closeDialog}
      title="Create share link"
      description="Anyone with this link can access the resume. Choose what they can do."
    >
      {createdLink ? (
        <div className="mt-5 flex flex-col gap-3">
          <div className="rounded-lg border border-border-hairline bg-pure-white p-4">
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert className="h-4 w-4 text-secondary-text" aria-hidden="true" />
              <p className="text-sm text-main-text">Share link created</p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={createdLink}
                readOnly
                className="flex-1 rounded-md border border-border-hairline bg-warm-off-white/50 px-3 py-2 text-sm text-main-text focus:outline-none"
              />
              <button
                type="button"
                onClick={copyLink}
                className="rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs text-secondary-text">
              Anyone with this link can {roleLabel.toLowerCase()}.{' '}
              {expiresInHours > 0 ? `Expires in ${expiresInHours} hours.` : 'No expiration.'}
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeDialog}
              className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
          <div>
            <label
              htmlFor="share-label"
              className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1"
            >
              Label (optional)
            </label>
            <input
              id="share-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="e.g. Review for hiring manager"
              className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
              maxLength={120}
            />
          </div>

          <div>
            <label
              htmlFor="share-role"
              className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1"
            >
              Permission
            </label>
            <select
              id="share-role"
              value={role}
              onChange={(event) => setRole(event.target.value as 'reader' | 'reviewer')}
              className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
            >
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="share-expires"
              className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1"
            >
              Expires in (hours)
            </label>
            <input
              id="share-expires"
              type="number"
              value={expiresInHours}
              onChange={(event) => {
                const v = parseInt(event.target.value, 10)
                if (!isNaN(v) && v >= 1 && v <= 8760) setExpiresInHours(v)
              }}
              min={1}
              max={8760}
              className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
            />
            <p className="mt-1 text-xs text-secondary-text">
              Default is 7 days (168 hours). Max 1 year (8760 hours).
            </p>
          </div>

          <div className="flex items-start gap-2">
            <input
              id="share-download-pdf"
              type="checkbox"
              checked={allowDownloadPdf}
              onChange={(event) => setAllowDownloadPdf(event.target.checked)}
              className="mt-0.5 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
            />
            <label htmlFor="share-download-pdf" className="text-sm text-secondary-text">
              Allow PDF download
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
                  <Share2 className="h-3.5 w-3.5 mr-2" aria-hidden="true" />
                  Create link
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}


