// A single share link row: role, expiration, status, access info, and actions.
import type { ShareLinkSummary } from '../../lib/resumes/api'
import { Clock, ShieldAlert, Trash2 } from 'lucide-react'

interface ShareLinkItemProps {
  share: ShareLinkSummary
  onRevoke: () => void
  onReview: () => void
}

function statusBadge(share: ShareLinkSummary): {
  label: string
  color: string
  bg: string
} {
  if (share.revoked_at !== null) {
    return { label: 'Revoked', color: 'text-amber-accent', bg: 'bg-amber-container/50' }
  }
  if (share.expires_at !== null && new Date(share.expires_at) < new Date()) {
    return { label: 'Expired', color: 'text-amber-accent', bg: 'bg-amber-container/50' }
  }
  return { label: 'Active', color: 'text-primary-teal', bg: 'bg-primary-teal/10' }
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ShareLinkItem({ share, onRevoke, onReview }: ShareLinkItemProps) {
  const status = statusBadge(share)
  const roleLabel =
    share.role === 'reviewer' ? 'Reviewer (comment + suggest)' : 'Reader (view only)'

  return (
    <div className="p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="inline-flex items-center rounded-md border border-border-hairline bg-pure-white px-2 py-0.5 text-[10px] font-semibold text-secondary-text uppercase tracking-tighter">
            v{share.pinned_version_number ?? 'live'}
          </span>
          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${status.color} ${status.bg} border-${status.color === 'text-primary-teal' ? 'primary-teal/30' : 'amber-accent/30'}`}>
            {status.label}
          </span>
          <span className="inline-flex items-center rounded-md border border-border-hairline bg-warm-off-white px-2 py-0.5 text-[10px] font-medium text-secondary-text uppercase tracking-tighter">
            {share.role}
          </span>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-xs font-semibold text-main-text">{share.label || '(no label)'}</p>
          <p className="text-[11px] text-secondary-text">
            {share.expires_at ? `Expires ${formatDate(share.expires_at)}` : 'No expiry'}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] text-secondary-text">
          <Clock className="h-3 w-3" aria-hidden="true" />
          <span>Accessed {share.access_count} time{share.access_count !== 1 ? 's' : ''}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-secondary-text">
          <span>{roleLabel}</span>
          {share.allow_download_pdf && (
            <span className="inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-1.5 text-[10px] font-semibold text-primary-teal">
              PDF download
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onReview}
            className="rounded-md border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            aria-label="View review activity"
          >
            <ShieldAlert className="h-3 w-3 mr-1" aria-hidden="true" />
            Feedback
          </button>
          {share.revoked_at === null && (
            <button
              type="button"
              onClick={onRevoke}
              className="rounded-md border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
              aria-label="Revoke share link"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
