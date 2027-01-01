// Public shared resume page. Accessible via /share/:token without authentication.
// Renders the shared resume (pinned or live) and, for reviewer links, allows
// commenting and suggesting changes.
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  ShieldAlert,
  Clock,
  MessageSquare,
  Edit2,
  Download,
} from 'lucide-react'
import {
  publicShareApi,
  type PublicShareView,
} from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { useToast } from '../ui/toastContext'

interface SectionPreviewProps {
  section: { id: string; title: string; shape: string; data: Record<string, unknown> }
}

function SectionPreview({ section }: SectionPreviewProps) {
  const data = section.data
  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-deep-evergreen mb-2 border-b border-border-hairline pb-1">
        {section.title}
      </h3>
      <div className="text-sm text-secondary-text space-y-1">
        {section.shape === 'header' && (
          <>
            {data.fullName && <p><strong>Name:</strong> {String(data.fullName)}</p>}
            {data.headline && <p><strong>Headline:</strong> {String(data.headline)}</p>}
            {data.email && <p><strong>Email:</strong> {String(data.email)}</p>}
            {data.phone && <p><strong>Phone:</strong> {String(data.phone)}</p>}
            {data.location && <p><strong>Location:</strong> {String(data.location)}</p>}
          </>
        )}
        {section.shape === 'richtext' && (
          <div className="prose prose-sm max-w-none">
            {String(data.body ?? '')}
          </div>
        )}
        {section.shape === 'entries' && Array.isArray(data.items) && (
          <ul className="list-disc list-inside space-y-1">
            {data.items.map((item, i) => (
              <li key={i} className="text-sm">
                {String((item as Record<string, unknown>).title ?? '')}{' '}
                {String((item as Record<string, unknown>).subtitle ?? '')}
              </li>
            ))}
          </ul>
        )}
        {section.shape === 'bullets' && Array.isArray(data.items) && (
          <ul className="list-disc list-inside space-y-1 text-sm">
            {data.items.map((item, i) => (
              <li key={i}>
                {String((item as Record<string, unknown>).text ?? '')}
              </li>
            ))}
          </ul>
        )}
        {section.shape === 'grouped' && (
          <p className="text-sm">{String(data.values ?? '')}</p>
        )}
        {!['header', 'richtext', 'entries', 'bullets', 'grouped'].includes(section.shape) && (
          <p className="text-xs text-secondary-text">{JSON.stringify(data)}</p>
        )}
      </div>
    </div>
  )
}

export function PublicSharePage() {
  const { token } = useParams<{ token: string }>()
  const { showToast } = useToast()

  const [share, setShare] = useState<PublicShareView | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error' | 'not_found' | 'gone'>('loading')
  const [commentBody, setCommentBody] = useState('')
  const [commentAuthor, setCommentAuthor] = useState('Reviewer')
  const [suggestSectionId, setSuggestSectionId] = useState('')
  const [suggestOriginal, setSuggestOriginal] = useState('')
  const [suggestProposed, setSuggestProposed] = useState('')
  const [suggestRationale, setSuggestRationale] = useState('')
  const [submitting, setSubmitting] = useState<'comment' | 'suggestion' | null>(null)

  const loadShare = useCallback(async () => {
    if (!token) return
    setLoadState('loading')
    try {
      const data = await publicShareApi.resolve(token)
      setShare(data)
      setLoadState('ready')
    } catch (cause) {
      const apiError = cause as ApiError
      if (apiError.status === 410) {
        setLoadState('gone')
      } else if (apiError.status === 404) {
        setLoadState('not_found')
      } else {
        const message = apiError.message || 'Could not load the shared resume.'
        setLoadState('error')
        showToast({ message })
      }
    }
  }, [token, showToast])

  useEffect(() => {
    // Initial data load is an effect-driven side effect that updates state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadShare()
  }, [loadShare])

  const isReviewer = share?.role === 'reviewer'
  const canComment = isReviewer && loadState === 'ready'
  const canSuggest = isReviewer && loadState === 'ready'

  const handleAddComment = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!token || !canComment) return
      setSubmitting('comment')
      try {
        await publicShareApi.createComment(token, {
          author_name: commentAuthor.trim() || 'Reviewer',
          body: commentBody.trim(),
          section_id: undefined,
        })
        setCommentBody('')
        // Refresh to show the new comment
        void loadShare()
        showToast({ message: 'Comment added.' })
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not add comment.'
        showToast({ message })
      } finally {
        setSubmitting(null)
      }
    },
    [token, canComment, commentBody, commentAuthor, loadShare, showToast],
  )

  const handleAddSuggestion = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!token || !canSuggest) return
      setSubmitting('suggestion')
      try {
        await publicShareApi.createSuggestion(token, {
          section_id: suggestSectionId.trim(),
          original_text: suggestOriginal.trim(),
          proposed_text: suggestProposed.trim(),
          rationale: suggestRationale.trim(),
          author_name: 'Reviewer',
        })
        setSuggestSectionId('')
        setSuggestOriginal('')
        setSuggestProposed('')
        setSuggestRationale('')
        void loadShare()
        showToast({ message: 'Suggestion submitted.' })
      } catch (cause) {
        const message =
          cause instanceof ApiError ? cause.message : 'Could not submit suggestion.'
        showToast({ message })
      } finally {
        setSubmitting(null)
      }
    },
    [
      token,
      canSuggest,
      suggestSectionId,
      suggestOriginal,
      suggestProposed,
      suggestRationale,
      loadShare,
      showToast,
    ],
  )

  const handleDownloadPdf = async () => {
    if (!token) return
    try {
      const { blob, filename } = await publicShareApi.downloadPdf(token)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || 'resume.pdf'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (cause) {
      const message =
        cause instanceof ApiError ? cause.message : 'Could not download PDF.'
      showToast({ message })
    }
  }

  if (loadState === 'loading') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white">
        <div className="flex flex-col items-center justify-center py-10 text-secondary-text">
          <Clock className="h-6 w-6 animate-spin mb-2" aria-hidden="true" />
          <p>Loading shared resume…</p>
        </div>
      </main>
    )
  }

  if (loadState === 'not_found') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-accent mb-3" aria-hidden="true" />
        <h1 className="font-headline text-2xl text-deep-evergreen">Share link not found</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">
          This share link is invalid or does not exist.
        </p>
      </main>
    )
  }

  if (loadState === 'gone') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-accent mb-3" aria-hidden="true" />
        <h1 className="font-headline text-2xl text-deep-evergreen">Share link no longer available</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">
          This share link has been revoked or has expired.
        </p>
      </main>
    )
  }

  if (!share || loadState !== 'ready') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <h1 className="font-headline text-2xl text-deep-evergreen">Unable to load share</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">Please try again later.</p>
      </main>
    )
  }

  const sections = (share.content as { sections?: SectionPreviewProps['section'][] } | null)
    ?.sections ?? []

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white">
        <div className="px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowBack />
              <h1 className="font-headline text-lg text-deep-evergreen">{share.title}</h1>
              {share.pinned && (
                <span className="inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-2 py-0.5 text-[10px] font-semibold text-primary-teal">
                  Pinned version {share.version_number}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                share.role === 'reviewer' ? 'border-primary-teal/30 bg-primary-teal/10 text-primary-teal' : 'border-border-hairline bg-warm-off-white text-secondary-text'
              }`}>
                {share.role}
              </span>
              {share.allow_download_pdf && (
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-xs font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                  aria-label="Download PDF"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  PDF
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-secondary-text">
            Shared by {share.owner_display_name}{share.label ? ` — ${share.label}` : ''}{share.expires_at ? ` · Expires ${new Date(share.expires_at).toLocaleDateString()}` : ''}
          </p>
        </div>
      </header>

      <div className="px-4 pb-8 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <section className="rounded-lg border border-border-hairline bg-pure-white shadow-xs p-6">
            <h2 className="font-headline text-sm text-deep-evergreen mb-4">Resume</h2>
            {sections.length > 0 ? (
              <div className="space-y-6">
                {sections.map((section) => (
                  <SectionPreview key={section.id} section={section} />
                ))}
              </div>
            ) : (
              <p className="text-secondary-text text-sm">No content.</p>
            )}
          </section>

          {(canComment || canSuggest) && (
            <section className="mt-6 rounded-lg border border-border-hairline bg-pure-white shadow-xs p-6">
              <h2 className="font-headline text-sm text-deep-evergreen mb-4 flex items-center gap-2">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Add feedback
              </h2>
              <p className="text-sm text-secondary-text mb-4">
                You can {canComment ? 'leave comments' : ''}{canComment && canSuggest ? ' and ' : ''}{canSuggest ? 'suggest text changes' : ''} on this shared resume.
              </p>
              <div className="space-y-4">
                {canComment && (
                  <form onSubmit={handleAddComment} className="space-y-3">
                    <div>
                      <label htmlFor="public-comment-author" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                        Your name
                      </label>
                      <input
                        id="public-comment-author"
                        value={commentAuthor}
                        onChange={(event) => setCommentAuthor(event.target.value)}
                        placeholder="Reviewer"
                        className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                        maxLength={120}
                      />
                    </div>
                    <div>
                      <label htmlFor="public-comment-body" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                        Comment
                      </label>
                      <textarea
                        id="public-comment-body"
                        value={commentBody}
                        onChange={(event) => setCommentBody(event.target.value)}
                        rows={3}
                        placeholder="Share your feedback…"
                        className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting === 'comment' || !commentBody.trim()}
                      className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {submitting === 'comment' ? (
                        <>
                          <Clock className="h-3.5 w-3.5 animate-spin mr-2" aria-hidden="true" />
                          Posting…
                        </>
                      ) : (
                        <>
                          <MessageSquare className="h-3.5 w-3.5 mr-2" aria-hidden="true" />
                          Add comment
                        </>
                      )}
                    </button>
                  </form>
                )}
                {canSuggest && (
                  <form onSubmit={handleAddSuggestion} className="space-y-3">
                    <div>
                      <label htmlFor="public-suggest-section" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                        Section ID
                      </label>
                      <input
                        id="public-suggest-section"
                        value={suggestSectionId}
                        onChange={(event) => setSuggestSectionId(event.target.value)}
                        placeholder="e.g. summary"
                        className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-secondary-text">
                        The section id from the resume (e.g. "summary", "experience").
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="public-suggest-original" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                          Original text
                        </label>
                        <textarea
                          id="public-suggest-original"
                          value={suggestOriginal}
                          onChange={(event) => setSuggestOriginal(event.target.value)}
                          rows={2}
                          placeholder="Text to replace"
                          className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="public-suggest-proposed" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                          Proposed text
                        </label>
                        <textarea
                          id="public-suggest-proposed"
                          value={suggestProposed}
                          onChange={(event) => setSuggestProposed(event.target.value)}
                          rows={2}
                          placeholder="Replacement text"
                          className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="public-suggest-rationale" className="block text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                        Rationale (optional)
                      </label>
                      <textarea
                        id="public-suggest-rationale"
                        value={suggestRationale}
                        onChange={(event) => setSuggestRationale(event.target.value)}
                        rows={2}
                        placeholder="Why suggest this change?"
                        className="block w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={
                        submitting === 'suggestion' ||
                        !suggestSectionId.trim() ||
                        !suggestOriginal.trim() ||
                        !suggestProposed.trim()
                      }
                      className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {submitting === 'suggestion' ? (
                        <>
                          <Clock className="h-3.5 w-3.5 animate-spin mr-2" aria-hidden="true" />
                          Submitting…
                        </>
                      ) : (
                        <>
                          <Edit2 className="h-3.5 w-3.5 mr-2" aria-hidden="true" />
                          Submit suggestion
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </section>
          )}
          {(share.comments.length > 0 || share.suggestions.length > 0) && (
            <section className="mt-6 rounded-lg border border-border-hairline bg-pure-white shadow-xs p-6">
              <h2 className="font-headline text-sm text-deep-evergreen mb-3 flex items-center gap-2">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Feedback
              </h2>
              <div className="space-y-3">
                {share.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-md border border-border-hairline bg-warm-off-white/50">
                    <p className="text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                      {c.author_name}{c.is_owner_author ? ' (owner)' : ''}
                    </p>
                    <p className="text-sm text-main-text mb-1">{c.body}</p>
                    {c.resolved && (
                      <span className="inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-1.5 py-0 text-[10px] font-semibold text-primary-teal">
                        Resolved
                      </span>
                    )}
                  </div>
                ))}
                {share.suggestions.map((s) => (
                  <div key={s.id} className="p-3 rounded-md border border-border-hairline bg-warm-off-white/50">
                    <p className="text-xs font-semibold text-secondary-text uppercase tracking-wider mb-1">
                      Suggestion from {s.author_name}
                    </p>
                    <p className="text-sm text-main-text mb-1">
                      <span className="text-secondary-text line-through">{s.original_text}</span>
                      {' → '}
                      <span className="text-primary-teal">{s.proposed_text}</span>
                    </p>
                    <span className={`inline-flex items-center rounded-md border px-1.5 py-0 text-[10px] font-semibold ${
                      s.status === 'pending' ? 'border-amber-accent/30 bg-amber-container/50 text-amber-accent' : 'border-border-hairline bg-warm-off-white text-secondary-text'
                    }`}>
                      {s.status}
                    </span>
                    {s.status === 'approved' && (
                      <span className="ml-2 inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-1.5 py-0 text-[10px] font-semibold text-primary-teal">
                        Applied
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function ArrowBack() {
  return (
    <svg
      className="h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  )
}
