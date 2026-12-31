// Resume import review page — redesigned for clarity and scannability.
//
// Presents the provider-independent extraction review as a professional
// document-review tool: grouped personal info, professional experience/education
// entries, compact skills, and classified additional information. Editing is
// intentional (per-entry edit forms) rather than showing every input at once.
// The underlying review payload structure and stable IDs are preserved so the
// existing PATCH /review contract continues to work unchanged.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useToast } from '../components/ui/toastContext'
import { ApiError } from '../lib/apiClient'
import { resumeImportApi } from '../lib/resumes/importApi'
import { PATHS } from '../lib/routes'
import type { ResumeImportResponse, ReviewField, ReviewSection } from '../types/resumeImport'
import { countSelected, type SaveState } from '../components/import/reviewState'
import { ImportReviewHeader } from '../components/import/ImportReviewHeader'
import { ImportOverview } from '../components/import/ImportOverview'
import { ReviewSection as ImportReviewSection } from '../components/import/ReviewSection'

export function ResumeImportReviewPage() {
  const { importId } = useParams<{ importId: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [review, setReview] = useState<ResumeImportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const saveStateRef = useRef<SaveState>('idle')
  const saveErrorRef = useRef<string | null>(null)
  const fieldErrorsRef = useRef<Record<string, string>>({})
  const dirtyRef = useRef(false)
  const saveTimerRef = useRef<number | null>(null)
  const lastSavedRef = useRef<string>('')
  const reviewRef = useRef<ResumeImportResponse | null>(null)
  const savingRef = useRef<Promise<void> | null>(null)
  const queuedSaveRef = useRef(false)

  useEffect(() => {
    document.title = 'Review your resume — Resumate'
  }, [])

  // ------------------------------------------------------------------
  // Load
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!importId) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const data = await resumeImportApi.get(importId)
        if (cancelled) return
        setReview(data)
        reviewRef.current = data
        lastSavedRef.current = JSON.stringify(toPatchPayload(data))
        dirtyRef.current = false
        saveStateRef.current = 'idle'
        setSaveState('idle')
        fieldErrorsRef.current = {}
      } catch (cause) {
        if (cancelled) return
        setLoadError(cause instanceof Error ? cause.message : 'Could not load this import')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [importId])

  const reload = async () => {
    if (!importId) return
    setLoading(true)
    setLoadError(null)
    try {
      const data = await resumeImportApi.get(importId)
      setReview(data)
      reviewRef.current = data
      lastSavedRef.current = JSON.stringify(toPatchPayload(data))
      dirtyRef.current = false
      saveStateRef.current = 'idle'
      setSaveState('idle')
      fieldErrorsRef.current = {}
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Could not load this import')
    } finally {
      setLoading(false)
    }
  }

  // ------------------------------------------------------------------
  // Persist (autosave + manual flush)
  // ------------------------------------------------------------------
  const persistRef = useRef<(next?: ResumeImportResponse) => Promise<void>>(async () => {})

  const persist = useCallback(async (next?: ResumeImportResponse) => {
    if (!importId) return
    if (savingRef.current) {
      queuedSaveRef.current = true
      await savingRef.current
      if (queuedSaveRef.current) {
        queuedSaveRef.current = false
        await persistRef.current(reviewRef.current ?? undefined)
      }
      return
    }

    const current = next ?? reviewRef.current
    if (!current) return
    const payload = toPatchPayload(current)
    const serialized = JSON.stringify(payload)
    if (serialized === lastSavedRef.current) {
      dirtyRef.current = false
      setSaveState((s) => {
        const nextState = s === 'saving' ? 'saved' : s
        saveStateRef.current = nextState
        return nextState
      })
      return
    }

    const run = (async () => {
      saveStateRef.current = 'saving'
      setSaveState('saving')
      saveErrorRef.current = null
      setSaveError(null)
      fieldErrorsRef.current = {}
      try {
        const saved = await resumeImportApi.patchReview(importId, payload)
        if (
          !dirtyRef.current ||
          JSON.stringify(toPatchPayload(reviewRef.current!)) === serialized
        ) {
          setReview(saved)
          reviewRef.current = saved
          lastSavedRef.current = JSON.stringify(toPatchPayload(saved))
          dirtyRef.current = false
          saveStateRef.current = 'saved'
          setSaveState('saved')
        } else {
          lastSavedRef.current = JSON.stringify(toPatchPayload(saved))
          saveStateRef.current = 'idle'
          setSaveState('idle')
          queuedSaveRef.current = true
        }
      } catch (cause) {
        saveStateRef.current = 'error'
        setSaveState('error')
        if (cause instanceof ApiError && cause.fieldErrors && Object.keys(cause.fieldErrors).length > 0) {
          fieldErrorsRef.current = cause.fieldErrors
          const msg = cause.message || 'Could not save changes'
          saveErrorRef.current = msg
          setSaveError(msg)
        } else {
          fieldErrorsRef.current = {}
          const msg = cause instanceof Error ? cause.message : 'Could not save changes'
          saveErrorRef.current = msg
          setSaveError(msg)
        }
        throw cause
      } finally {
        savingRef.current = null
      }
    })()

    savingRef.current = run
    try {
      await run
    } finally {
      if (queuedSaveRef.current) {
        queuedSaveRef.current = false
        const latest = reviewRef.current
        if (latest) await persistRef.current(latest)
      }
    }
  }, [importId])

  useEffect(() => { persistRef.current = persist }, [persist])

  const scheduleSave = useCallback((next: ResumeImportResponse) => {
    dirtyRef.current = true
    fieldErrorsRef.current = {}
    saveStateRef.current = 'idle'
    setSaveState('idle')
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      void persist(next).catch(() => {})
    }, 800)
  }, [persist])

  useEffect(() => () => { if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current) }, [])

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])

  // ------------------------------------------------------------------
  // Immutable update helpers on the working review copy
  // ------------------------------------------------------------------
  const updateReview = useCallback(
    (updater: (current: ResumeImportResponse) => ResumeImportResponse) => {
      setReview((current) => {
        if (!current) return current
        const next = updater(current)
        reviewRef.current = next
        scheduleSave(next)
        return next
      })
    },
    [scheduleSave],
  )

  const setSectionSelected = (
    sections: ReviewSection[],
    sectionId: string,
    selected: boolean,
  ): ReviewSection[] =>
    sections.map((s) => {
      if (s.id !== sectionId) return s
      return {
        ...s,
        selected,
        entries: s.entries.map((e) => ({
          ...e,
          selected,
          fields: e.fields.map((f) => ({ ...f, selected })),
        })),
      }
    })

  const setEntrySelected = (
    sections: ReviewSection[],
    sectionId: string,
    entryId: string,
    selected: boolean,
  ): ReviewSection[] =>
    sections.map((s) => {
      if (s.id !== sectionId) return s
      return {
        ...s,
        entries: s.entries.map((e) => {
          if (e.id !== entryId) return e
          return {
            ...e,
            selected,
            fields: e.fields.map((f) => ({ ...f, selected })),
          }
        }),
        selected: selected ? true : s.entries.some((e) => e.selected),
      }
    })

  const setFieldSelected = (
    sections: ReviewSection[],
    sectionId: string,
    entryId: string,
    fieldId: string,
    selected: boolean,
  ): ReviewSection[] =>
    sections.map((s) => {
      if (s.id !== sectionId) return s
      return {
        ...s,
        entries: s.entries.map((e) => {
          if (e.id !== entryId) return e
          const fields = e.fields.map((f) =>
            f.id === fieldId ? { ...f, selected } : f,
          )
          return { ...e, fields, selected: fields.some((f) => f.selected) }
        }),
        selected: s.entries.some((e) => e.selected),
      }
    })

  const setFieldValue = (
    sections: ReviewSection[],
    sectionId: string,
    entryId: string,
    fieldId: string,
    value: ReviewField['value'],
  ): ReviewSection[] =>
    sections.map((s) => {
      if (s.id !== sectionId) return s
      return {
        ...s,
        entries: s.entries.map((e) => {
          if (e.id !== entryId) return e
          return {
            ...e,
            fields: e.fields.map((f) =>
              f.id === fieldId ? { ...f, value } : f,
            ),
          }
        }),
        selected: s.entries.some((e) => e.selected),
      }
    })

  // ------------------------------------------------------------------
  // Flush + confirm
  // ------------------------------------------------------------------
  const flushSave = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    if (review && dirtyRef.current) await persist(review)
  }

  const [confirming, setConfirming] = useState(false)

  const handleContinue = async () => {
    if (!importId || !reviewRef.current) return
    try {
      await flushSave()
    } catch {
      showToast({ message: 'Please fix save errors before continuing.' })
      return
    }
    const latest = reviewRef.current
    if (!latest) return
    if (saveStateRef.current === 'error' || saveErrorRef.current || dirtyRef.current) {
      showToast({ message: 'Please wait for your changes to save before continuing.' })
      return
    }
    if (latest.status === 'confirmed' && latest.resume_id) {
      navigate(PATHS.resume(latest.resume_id))
      return
    }
    setConfirming(true)
    try {
      const resume = await resumeImportApi.confirm(importId)
      showToast({ message: 'Resume created from imported data.' })
      navigate(PATHS.resume(resume.id))
    } catch (cause) {
      try {
        const refreshed = await resumeImportApi.get(importId)
        setReview(refreshed)
        reviewRef.current = refreshed
        if (refreshed.status === 'confirmed' && refreshed.resume_id) {
          showToast({ message: 'Import was already confirmed. Opening the resume.' })
          navigate(PATHS.resume(refreshed.resume_id))
          return
        }
      } catch {
        // ignore secondary fetch failure
      }
      showToast({ message: cause instanceof Error ? cause.message : 'Could not create resume from import' })
    } finally {
      setConfirming(false)
    }
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  if (loading) {
    return (
      <div className="min-h-screen bg-warm-off-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex items-center gap-3 text-secondary-text">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading extracted resume…
          </div>
        </div>
      </div>
    )
  }

  if (loadError || !review) {
    return (
      <div className="min-h-screen bg-warm-off-white">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <div className="rounded-xl border border-border-hairline bg-pure-white p-6">
            <h1 className="font-headline text-xl text-deep-evergreen">Could not load import</h1>
            <p className="mt-2 text-sm text-secondary-text">{loadError ?? 'Import not found.'}</p>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => void reload()}
                className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal"
              >
                Retry
              </button>
              <Link to={PATHS.dashboard} className="rounded-md border border-border-hairline px-4 py-2 text-sm text-main-text">
                Back to dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const counts = countSelected(review)

  return (
    <div className="min-h-screen bg-warm-off-white">
      <ImportReviewHeader
        review={review}
        loading={loading}
        onBack={() => navigate(PATHS.dashboard)}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pb-24">
        <ImportOverview review={review} />

        {review.warnings.length > 0 && (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Extraction notes</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {review.warnings.map((w, i) => (
                    <li key={`${w.code}-${i}`}>{w.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {saveState === 'error' && saveError && (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Could not save changes</p>
                <p className="mt-1">{saveError}</p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 space-y-4">
          {review.sections.map((section) => (
            <ImportReviewSection
              key={section.id}
              section={section}
              disabled={saveState === 'saving'}
              onSectionSelect={(selected: boolean) =>
                updateReview((current) => ({
                  ...current,
                  sections: setSectionSelected(current.sections, section.id, selected),
                }))
              }
              onFieldChange={(fieldId: string, value: ReviewField['value']) => {
                const sectionEntry = review.sections.find((s) => s.id === section.id)
                const entry = sectionEntry?.entries.find((e) => e.fields.some((f) => f.id === fieldId))
                if (!entry) return
                updateReview((current) => ({
                  ...current,
                  sections: setFieldValue(
                    current.sections,
                    section.id,
                    entry.id,
                    fieldId,
                    value,
                  ),
                }))
              }}
              onFieldSelect={(fieldId: string, selected: boolean) => {
                const sectionEntry = review.sections.find((s) => s.id === section.id)
                const entry = sectionEntry?.entries.find((e) => e.fields.some((f) => f.id === fieldId))
                if (!entry) return
                updateReview((current) => {
                  return {
                    ...current,
                    sections: setFieldSelected(
                      current.sections,
                      section.id,
                      entry.id,
                      fieldId,
                      selected,
                    ),
                  }
                })
              }}
              onEntrySelect={(entryId: string, selected: boolean) =>
                updateReview((current) => ({
                  ...current,
                  sections: setEntrySelected(current.sections, section.id, entryId, selected),
                }))
              }
            />
          ))}
          {review.sections.length === 0 && (
            <div className="rounded-xl border border-border-hairline bg-pure-white px-6 py-12 text-center">
              <p className="font-headline text-lg text-deep-evergreen">
                No information was extracted
              </p>
              <p className="mt-2 text-sm text-secondary-text">
                The parser didn't return recognizable sections. You can go back and try another file.
              </p>
            </div>
          )}
        </div>

        {counts.fields === 0 && (
          <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p>No fields are selected yet. Choose what to include before creating your resume.</p>
          </div>
        )}
      </main>

      <div className="sticky bottom-4 mt-8 flex flex-col gap-3 rounded-xl border border-border-hairline bg-pure-white/95 p-4 shadow-paper backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-secondary-text">
          {counts.sections} sections · {counts.entries} entries · {counts.fields} fields selected for import.
        </p>
        <div className="flex gap-3">
          <Link
            to={PATHS.dashboard}
            className="rounded-md border border-border-hairline px-4 py-2 text-sm text-main-text hover:bg-soft-mint"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => void handleContinue()}
            disabled={confirming || saveState === 'saving' || counts.fields === 0}
            className="inline-flex items-center gap-2 rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-60"
          >
            {confirming ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Creating resume…
              </>
            ) : (
              review.status === 'confirmed' && review.resume_id ? 'Open resume' : 'Create resume'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

function toPatchPayload(review: ResumeImportResponse) {
  return { sections: review.sections, warnings: review.warnings }
}
