// Sidebar panel showing review activity across all shares of a resume:
// pending suggestions and unresolved comments, with owner actions.
import type { ShareLinkSummary } from '../../lib/resumes/api'
import { shareApi } from '../../lib/resumes/api'
import { type SuggestedChangeOut, type ShareCommentOut } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { RefreshCw, MessageSquare } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'

interface ReviewActivityPanelProps {
  shares: ShareLinkSummary[]
}

export function ReviewActivityPanel({ shares }: ReviewActivityPanelProps) {
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [comments, setComments] = useState<ShareCommentOut[]>([])
  const [suggestions, setSuggestions] = useState<SuggestedChangeOut[]>([])
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  const pendingSuggestions = suggestions.filter((s) => s.status === 'pending')
  const unresolvedComments = comments.filter((c) => !c.resolved)

  const loadReview = useCallback(async () => {
    // We need a resume id; get it from the first share.
    const resumeId = shares[0]?.resume_id
    if (!resumeId) return
    setLoadState('loading')
    try {
      const bundle = await shareApi.getReview(resumeId)
      setComments(bundle.comments)
      setSuggestions(bundle.suggestions)
      setLoadState('ready')
    } catch (cause) {
      const message =
        cause instanceof ApiError ? cause.message : 'Could not load review activity.'
      setError(message)
      setLoadState('error')
      showToast({ message })
    }
  }, [shares, showToast])

  useEffect(() => {
    // Initial data load is an effect-driven side effect that updates state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (shares.length > 0) void loadReview()
  }, [shares, loadReview])

  const handleApprove = useCallback(
    async (suggestion: SuggestedChangeOut) => {
      if (!window.confirm('Approve this suggestion and apply it to the resume?')) return
      try {
        await shareApi.approveSuggestion(suggestion.id, { review_note: '', apply: true })
        showToast({ message: 'Suggestion approved and applied.' })
        void loadReview()
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not approve suggestion.'
        showToast({ message })
      }
    },
    [loadReview, showToast],
  )

  const handleReject = useCallback(
    async (suggestion: SuggestedChangeOut) => {
      if (!window.confirm('Reject this suggestion? The original resume will remain unchanged.')) return
      try {
        await shareApi.rejectSuggestion(suggestion.id, { review_note: '' })
        showToast({ message: 'Suggestion rejected.' })
        void loadReview()
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not reject suggestion.'
        showToast({ message })
      }
    },
    [loadReview, showToast],
  )

  const handleResolve = useCallback(
    async (comment: ShareCommentOut) => {
      try {
        await shareApi.resolveComment(comment.id, { resolved: true })
        void loadReview()
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not resolve comment.'
        showToast({ message })
      }
    },
    [loadReview, showToast],
  )

  return (
    <>
      <section className="rounded-lg border border-border-hairline bg-pure-white shadow-xs">
      <div className="border-b border-border-hairline bg-warm-off-white p-4 flex items-center justify-between">
        <h2 className="font-headline text-sm text-deep-evergreen flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Review activity
        </h2>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <RefreshCw className="h-3 w-3 mr-1" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="p-4">
        <div className="grid gap-2 sm:grid-cols-2 mb-4">
          <Stat
            label="Pending suggestions"
            value={pendingSuggestions.length}
            color="text-amber-accent"
            border="border-amber-accent/30"
          />
          <Stat
            label="Unresolved comments"
            value={unresolvedComments.length}
            color="text-secondary-text"
            border="border-border-hairline"
          />
        </div>

        {(pendingSuggestions.length > 0 || unresolvedComments.length > 0) && (
          <div className="space-y-2">
            {pendingSuggestions.map((s) => (
              <div
                key={s.id}
                className="flex items-start gap-2 rounded-md border border-amber-accent/30 bg-amber-container/50 p-2"
              >
                <div className="flex-1">
                  <p className="text-xs font-semibold text-amber-accent">{s.section_id}</p>
                  <p className="text-[11px] text-secondary-text truncate">
                    “{s.original_text}” → “{s.proposed_text}”
                  </p>
                  <p className="mt-1 text-[10px] text-secondary-text">{s.author_name}</p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => handleApprove(s)}
                    className="rounded-md border border-primary-teal bg-primary-teal/10 px-2 py-1 text-[10px] font-semibold text-primary-teal hover:bg-primary-teal hover:text-white focus-visible:outline-none"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReject(s)}
                    className="rounded-md border border-border-hairline bg-pure-white px-2 py-1 text-[10px] font-semibold text-main-text hover:bg-soft-mint focus-visible:outline-none"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
            {unresolvedComments.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-2 rounded-md border border-border-hairline bg-pure-white p-2"
              >
                <div className="flex-1">
                  <p className="text-xs font-semibold text-secondary-text">{c.author_name}</p>
                  <p className="text-[11px] text-main-text truncate">{c.body}</p>
                  {c.section_id && (
                    <p className="mt-1 text-[10px] text-secondary-text">Section: {c.section_id}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleResolve(c)}
                  className="rounded-md border border-border-hairline bg-pure-white px-2 py-1 text-[10px] font-semibold text-main-text hover:bg-soft-mint focus-visible:outline-none"
                >
                  Resolve
                </button>
              </div>
            ))}
          </div>
        )}

        {pendingSuggestions.length === 0 && unresolvedComments.length === 0 && (
          <p className="text-xs text-secondary-text text-center py-4">
            No pending feedback.
          </p>
        )}
      </div>

      {loadState === 'error' && (
        <div className="border-t border-border-hairline p-3 bg-amber-container/50">
          <p className="text-xs text-amber-accent">{error}</p>
        </div>
      )}
    </section>

    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Review activity"
      description="Pending suggestions and unresolved comments across all shares."
    >
      <div className="mt-4 flex flex-col gap-2">
        {pendingSuggestions.map((s) => (
          <div key={s.id} className="p-3 rounded-lg border border-border-hairline bg-pure-white">
            <p className="text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
              Suggestion from {s.author_name}
            </p>
            <p className="text-sm text-main-text mb-2">
              <span className="text-secondary-text line-through">{s.original_text}</span>
              {' → '}
              <span className="text-primary-teal">{s.proposed_text}</span>
            </p>
            {s.rationale && (
              <p className="text-[11px] text-secondary-text mb-3">{s.rationale}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  handleReject(s)
                }}
                className="rounded-md border border-border-hairline bg-pure-white px-3 py-1.5 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  handleApprove(s)
                }}
                className="rounded-md bg-primary-teal px-3 py-1.5 text-xs font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none"
              >
                Approve
              </button>
            </div>
          </div>
        ))}
        {unresolvedComments.map((c) => (
          <div key={c.id} className="p-3 rounded-lg border border-border-hairline bg-pure-white">
            <p className="text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
              Comment from {c.author_name}
            </p>
            <p className="text-sm text-main-text mb-3">{c.body}</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                handleResolve(c)
              }}
              className="rounded-md border border-border-hairline bg-pure-white px-3 py-1.5 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none"
            >
              Mark resolved
            </button>
          </div>
        ))}
        {pendingSuggestions.length === 0 && unresolvedComments.length === 0 && (
          <p className="text-xs text-secondary-text text-center py-4">No pending feedback.</p>
        )}
      </div>
    </Dialog>
    </>
  )
}

function Stat({
  label,
  value,
  color = 'text-secondary-text',
  border = 'border-border-hairline',
}: {
  label: string
  value: number
  color?: string
  border?: string
}) {
  return (
    <div className={`rounded-lg border p-3 ${border}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-wider ${color}`}>{label}</p>
      <p className="mt-1 text-sm font-semibold text-main-text">{value}</p>
    </div>
  )
}
