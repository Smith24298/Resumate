// Owner-facing share management page for a resume.
// Lists all share links, allows creating new ones, revoking, and reviewing
// feedback (comments and suggestions).
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Share2 } from 'lucide-react'
import {
  shareApi,
  type ShareLinkSummary,
} from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { PATHS } from '../../lib/routes'
import { useToast } from '../ui/toastContext'
import { ShareDialog } from './ShareDialog'
import { ShareLinkItem } from './ShareLinkItem'
import { ReviewActivityPanel } from './ReviewActivityPanel'

export function ShareManagementPage() {
  const { id } = useParams<{ id: string }>()
  const { showToast } = useToast()

  const [shares, setShares] = useState<ShareLinkSummary[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const loadShares = useCallback(async () => {
    if (!id) return
    setLoadState('loading')
    setLoadError(null)
    try {
      const data = await shareApi.list(id)
      setShares(data)
      setLoadState('ready')
    } catch (cause) {
      const message =
        cause instanceof ApiError ? cause.message : 'Could not load share links.'
      setLoadError(message)
      setLoadState('error')
      showToast({ message })
    }
  }, [id, showToast])

  useEffect(() => {
    // Initial data load is an effect-driven side effect that updates state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadShares()
  }, [loadShares])

  const handleShareCreated = useCallback(() => {
    setCreateOpen(false)
    void loadShares()
  }, [loadShares])

  const handleRevoke = useCallback(
    async (shareId: string) => {
      if (!window.confirm('Revoke this share link? Anyone with the link will lose access.')) return
      try {
        await shareApi.revoke(shareId)
        showToast({ message: 'Share link revoked.' })
        void loadShares()
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not revoke share link.'
        showToast({ message })
      }
    },
    [loadShares, showToast],
  )

  if (!id) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <h1 className="font-headline text-2xl text-deep-evergreen">Resume not found</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">No resume id was provided.</p>
      </main>
    )
  }

  if (loadState === 'error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <h1 className="font-headline text-2xl text-deep-evergreen">Could not load shares</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">{loadError}</p>
      </main>
    )
  }

  const activeShares = shares.filter((s) => s.is_active)
  const revokedShares = shares.filter((s) => s.revoked_at !== null)
  const expiredShares = shares.filter(
    (s) => s.is_active && s.expires_at !== null && new Date(s.expires_at) < new Date(),
  )

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white">
        <div className="px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link to={PATHS.resume(id)} className="rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal" aria-label="Back to editor">
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <h1 className="font-headline text-lg text-deep-evergreen">Share links</h1>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share link
            </button>
          </div>
          <p className="mt-2 text-sm text-secondary-text">
            Share a secure link so others can view or review this resume. Anyone
            with the link can access it within the permissions you set.
          </p>
        </div>
      </header>

      <div className="px-4 pb-8 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
              <section className="rounded-lg border border-border-hairline bg-pure-white shadow-xs">
                <div className="border-b border-border-hairline bg-warm-off-white p-4">
                  <h2 className="font-headline text-sm text-deep-evergreen">Active links ({activeShares.length})</h2>
                </div>
                <div className="divide-y divide-border-hairline">
                  {activeShares.length === 0 ? (
                    <div className="p-6 text-center text-secondary-text">
                      <p>No active share links.</p>
                    </div>
                  ) : (
                    activeShares.map((share) => (
                      <ShareLinkItem
                        key={share.id}
                        share={share}
                        onRevoke={() => handleRevoke(share.id)}
                        onReview={() => {}}
                      />
                    ))
                  )}
                </div>
              </section>

              {revokedShares.length > 0 && (
                <section className="mt-6 rounded-lg border border-border-hairline bg-pure-white shadow-xs">
                  <div className="border-b border-border-hairline bg-warm-off-white p-4">
                    <h2 className="font-headline text-sm text-deep-evergreen">Revoked links ({revokedShares.length})</h2>
                  </div>
                  <div className="divide-y divide-border-hairline">
                    {revokedShares.map((share) => (
                      <ShareLinkItem
                        key={share.id}
                        share={share}
                        onRevoke={() => {}}
                        onReview={() => {}}
                      />
                    ))}
                  </div>
                </section>
              )}

              {expiredShares.length > 0 && (
                <section className="mt-6 rounded-lg border border-border-hairline bg-pure-white shadow-xs">
                  <div className="border-b border-border-hairline bg-warm-off-white p-4">
                    <h2 className="font-headline text-sm text-deep-evergreen">Expired links ({expiredShares.length})</h2>
                  </div>
                  <div className="divide-y divide-border-hairline">
                    {expiredShares.map((share) => (
                      <ShareLinkItem
                        key={share.id}
                        share={share}
                        onRevoke={() => {}}
                        onReview={() => {}}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="lg:col-span-4">
              <ReviewActivityPanel shares={shares} />
            </div>
          </div>
        </div>
      </div>

      <ShareDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        resumeId={id}
        onCreated={handleShareCreated}
      />
    </div>
  )
}
