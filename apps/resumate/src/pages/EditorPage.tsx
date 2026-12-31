// Loads `/resume/:id` into the document store and gates navigation on autosave:
// in-app route changes and `beforeunload` call `flushSave()` first. When a save
// fails or changes are still unsaved, an explicit confirm dialog asks the user
// whether to leave anyway or stay — changes are never silently discarded.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useBlocker, useParams } from 'react-router-dom'
import { ArrowLeft, RotateCw } from 'lucide-react'
import { EditorShell } from '../components/layout/EditorShell'
import { ResumeCardSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/toastContext'
import { Dialog } from '../components/ui/Dialog'
import { PATHS } from '../lib/routes'
import { useDocumentStore } from '../store/documentStore'

export function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const status = useDocumentStore((state) => state.status)
  const saveStatus = useDocumentStore((state) => state.saveStatus)
  const error = useDocumentStore((state) => state.error)
  const loadResume = useDocumentStore((state) => state.loadResume)
  const flushSave = useDocumentStore((state) => state.flushSave)
  const retrySave = useDocumentStore((state) => state.retrySave)
  const { showToast } = useToast()
  const pendingRef = useRef(false)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)

  useEffect(() => {
    document.title = 'Editor — Resumate'
  }, [])

  useEffect(() => {
    if (id) void loadResume(id)
  }, [id, loadResume])

  useEffect(() => {
    pendingRef.current = status === 'ready' && saveStatus !== 'saved'
  }, [status, saveStatus])

  // In-app navigation waits for an in-flight or debounced save. When the save
  // fails or changes remain unsaved, an explicit confirm dialog decides whether
  // to proceed or stay on the page.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      pendingRef.current && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    let proceeded = false
    void flushSave().then(() => {
      const { saveStatus } = useDocumentStore.getState()
      const stillUnsaved = saveStatus === 'dirty' || saveStatus === 'error'
      if (!stillUnsaved) {
        proceeded = true
        blocker.proceed()
      } else {
        setShowLeaveConfirm(true)
      }
    })
    return () => {
      if (!proceeded) blocker.reset?.()
    }
  }, [blocker, flushSave])

  const handleLeaveConfirm = (leave: boolean) => {
    setShowLeaveConfirm(false)
    if (leave) blocker.proceed?.()
    else blocker.reset?.()
  }

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!pendingRef.current) return
      event.preventDefault()
      event.returnValue = ''
      void flushSave()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [flushSave])

  useEffect(() => {
    if (saveStatus !== 'error') return
    showToast({
      message: error ?? 'Save failed',
      actionLabel: 'Retry',
      durationMs: 8000,
      onAction: () => void retrySave(),
    })
  }, [saveStatus, error, retrySave, showToast])

  if (!id || status === 'notFound') {
    return (
      <StatePage
        title="Resume not found"
        description="This resume no longer exists, or the link is incorrect."
      />
    )
  }

  if (status === 'error') {
    return (
      <StatePage
        title="Could not open this resume"
        description={error ?? 'An unexpected error occurred.'}
        action={
          <button
            type="button"
            onClick={() => void loadResume(id)}
            className="inline-flex items-center gap-2 rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <RotateCw className="h-4 w-4" />
            Retry
          </button>
        }
      />
    )
  }

  if (status !== 'ready') {
    return (
      <div className="grid min-h-screen grid-cols-1 gap-4 bg-warm-off-white p-4 sm:grid-cols-3" aria-busy="true">
        <ResumeCardSkeleton />
        <ResumeCardSkeleton />
        <ResumeCardSkeleton />
      </div>
    )
  }

  return (
    <>
      <EditorShell resumeId={id} />
      <Dialog
        open={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        title="Unsaved changes"
        description={
          saveStatus === 'error'
            ? `Your changes could not be saved${error ? `: ${error}` : ''}. Leaving will discard them.`
            : 'You have unsaved changes. Leaving will discard them.'
        }
      >
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => handleLeaveConfirm(false)}
            className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:bg-soft-mint"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={() => handleLeaveConfirm(true)}
            className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal"
          >
            Leave anyway
          </button>
        </div>
      </Dialog>
    </>
  )
}

function StatePage({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
      <h1 className="font-headline text-2xl text-deep-evergreen">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-secondary-text">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={PATHS.dashboard}
          className="inline-flex items-center gap-2 rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:border-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>
        {action}
      </div>
    </main>
  )
}
