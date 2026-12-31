// Route page for /resume/:id/versions. Loads the version timeline, renders it,
// and coordinates checkpoint creation, version inspection, comparison, and
// restoration. Restoration is the only path that mutates the live resume, and
// it always goes through an explicit confirm dialog.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock, Plus, RotateCw } from 'lucide-react'
import {
  resumeApi,
  versionsApi,
  type ResumeRecord,
  type VersionDetail as VersionDetailDto,
  type VersionSummary,
} from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { PATHS } from '../../lib/routes'
import { useToast } from '../ui/toastContext'
import { useDocumentStore } from '../../store/documentStore'
import { VersionTimeline } from './VersionTimeline'
import { VersionDetail } from './VersionDetail'
import { CreateVersionDialog } from './CreateVersionDialog'
import { RestoreConfirmDialog } from './RestoreConfirmDialog'
import { VersionComparison } from './VersionComparison'

type LoadState = 'loading' | 'ready' | 'error'

const PAGE_SIZE = 50
const SOURCE_OPTIONS = [
  { value: '', label: 'All sources' },
  { value: 'manual', label: 'Manual' },
  { value: 'auto', label: 'Automatic' },
  { value: 'import', label: 'Import' },
  { value: 'template', label: 'Template' },
  { value: 'restore', label: 'Restore' },
  { value: 'ai', label: 'AI' },
]

interface RestoreTarget {
  versionId: string
  versionNumber: number
}

interface ComparisonTarget {
  base: VersionSummary
  /** `null` means the current live resume. */
  target: VersionDetailDto | null
}

export function VersionHistoryPage() {
  const { id } = useParams<{ id: string }>()
  const { showToast } = useToast()
  const loadResume = useDocumentStore((state) => state.loadResume)

  const [resume, setResume] = useState<ResumeRecord | null>(null)
  const [versions, setVersions] = useState<VersionSummary[]>([])
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedVersion, setSelectedVersion] = useState<VersionDetailDto | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<RestoreTarget | null>(null)
  const [comparison, setComparison] = useState<ComparisonTarget | null>(null)
  const [sourceFilter, setSourceFilter] = useState('')
  const [nextOffset, setNextOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  const loadData = useCallback(async () => {
    if (!id) return
    setLoadState('loading')
    setLoadError(null)
    try {
      const [resumeRecord, versionList] = await Promise.all([
        resumeApi.get(id),
        versionsApi.list(id, {
          limit: PAGE_SIZE,
          offset: 0,
          ...(sourceFilter ? { source_type: sourceFilter } : {}),
        }),
      ])
      setResume(resumeRecord)
      setVersions(versionList)
      setNextOffset(versionList.length)
      setHasMore(versionList.length === PAGE_SIZE)
      setLoadState('ready')
    } catch (cause) {
      const message =
        cause instanceof ApiError
          ? cause.message
          : 'Could not load the version history.'
      setLoadError(message)
      setLoadState('error')
      showToast({ message })
    }
  }, [id, showToast, sourceFilter])

  const loadMore = useCallback(async () => {
    if (!id || !hasMore || loadingMore) return
    setLoadingMore(true)
    try {
      const more = await versionsApi.list(id, {
        limit: PAGE_SIZE,
        offset: nextOffset,
        ...(sourceFilter ? { source_type: sourceFilter } : {}),
      })
      setVersions((current) => [
        ...current,
        ...more.filter((version) => !current.some((item) => item.id === version.id)),
      ])
      setNextOffset((current) => current + more.length)
      setHasMore(more.length === PAGE_SIZE)
    } catch (cause) {
      const message =
        cause instanceof ApiError
          ? cause.message
          : 'Could not load older versions.'
      showToast({ message })
    } finally {
      setLoadingMore(false)
    }
  }, [id, hasMore, loadingMore, nextOffset, sourceFilter, showToast])

  useEffect(() => {
    // Initial data load is an effect-driven side effect that updates state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData()
  }, [loadData])

  const currentVersion = versions.find((version) => version.is_current)

  const handleVersionSelect = useCallback(
    async (version: VersionSummary) => {
      if (!id) return
      setSelectedVersion(null)
      try {
        const detail = await versionsApi.get(id, version.id)
        setSelectedVersion(detail)
      } catch (cause) {
        const message =
          cause instanceof ApiError
            ? cause.message
            : 'Could not load this version.'
        showToast({ message })
      }
    },
    [id, showToast],
  )

  const handleCheckpointCreated = useCallback(() => {
    setSelectedVersion(null)
    void loadData()
  }, [loadData])

  const handleRestore = useCallback(
    (versionId: string, versionNumber: number) => {
      setRestoreTarget({ versionId, versionNumber })
      setRestoreOpen(true)
    },
    [],
  )

  const handleRestored = useCallback(
    (restoredResume: ResumeRecord, restoredVersion: VersionDetailDto) => {
      setResume(restoredResume)
      setSelectedVersion(restoredVersion)
      // Refresh the editor document so the live doc reflects the restore, and
      // refresh the timeline to include the new version created by restore.
      if (id) {
        void loadResume(id)
      }
      void loadData()
    },
    [id, loadResume, loadData],
  )

  const handleRetry = useCallback(() => {
    void loadData()
  }, [loadData])

  const handleCompareWithLive = useCallback(() => {
    if (!selectedVersion) return
    setComparison({ base: selectedVersion, target: null })
  }, [selectedVersion])

  const handleCompareVersions = useCallback(
    (base: VersionSummary) => {
      if (!selectedVersion || base.id === selectedVersion.id) return
      setComparison({ base, target: selectedVersion })
    },
    [selectedVersion],
  )

  if (!id) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <h1 className="font-headline text-2xl text-deep-evergreen">Resume not found</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">No resume id was provided.</p>
        <div className="mt-6">
          <Link
            to={PATHS.dashboard}
            className="inline-flex items-center gap-2 rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:border-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </div>
      </main>
    )
  }

  if (loadState === 'error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
        <h1 className="font-headline text-2xl text-deep-evergreen">Could not load version history</h1>
        <p className="mt-2 max-w-md text-sm text-secondary-text">{loadError}</p>
        <div className="mt-6 flex gap-2 justify-center">
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <RotateCw className="h-4 w-4 mr-2" aria-hidden="true" />
            Retry
          </button>
          <Link
            to={PATHS.resume(id)}
            className="inline-flex items-center gap-2 rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:border-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to editor
          </Link>
        </div>
      </main>
    )
  }

  const isEmpty = versions.length === 0

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white">
        <div className="px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                to={PATHS.resume(id)}
                className="rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                aria-label="Back to editor"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <h1 className="font-headline text-lg text-deep-evergreen">Version history</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="version-source-filter" className="sr-only">
                Filter versions by source
              </label>
              <select
                id="version-source-filter"
                value={sourceFilter}
                onChange={(event) => setSourceFilter(event.target.value)}
                className="rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:outline-none focus:ring-2 focus:ring-primary-teal/20"
              >
                {SOURCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create checkpoint
              </button>
            </div>
          </div>
          <p className="mt-2 text-sm text-secondary-text">
            Snapshots of this resume. Historical versions are immutable;
            restoring one creates a new version rather than overwriting it.
          </p>
        </div>
      </header>

      <div className="px-4 pb-8 sm:px-6">
        <div className="max-w-6xl mx-auto">
          {loadState === 'loading' ? (
            <LoadingState />
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7">
                  <VersionTimeline
                    versions={versions}
                    isLoading={false}
                    onSelect={handleVersionSelect}
                  />
                  {hasMore && (
                    <div className="mt-3 flex justify-center">
                      <button
                        type="button"
                        onClick={() => void loadMore()}
                        disabled={loadingMore}
                        className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40"
                      >
                        {loadingMore ? 'Loading older versions…' : 'Load older versions'}
                      </button>
                    </div>
                  )}
                </div>
                {selectedVersion && (
                  <div className="lg:col-span-5">
                    <VersionDetail
                      version={selectedVersion}
                      currentVersion={currentVersion ?? null}
                      versions={versions}
                      onRestore={() =>
                        handleRestore(selectedVersion.id, selectedVersion.version_number)
                      }
                      onCompare={handleCompareVersions}
                      onCompareLive={handleCompareWithLive}
                    />
                  </div>
                )}
                {!selectedVersion && !isEmpty && (
                  <div className="lg:col-span-5">
                    <EmptySelection />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <CreateVersionDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        resumeId={id}
        onCreated={handleCheckpointCreated}
      />
      {restoreTarget && (
        <RestoreConfirmDialog
          key={restoreTarget.versionId}
          open={restoreOpen}
          onClose={() => {
            setRestoreOpen(false)
            setRestoreTarget(null)
          }}
          resumeId={id}
          versionId={restoreTarget.versionId}
          versionNumber={restoreTarget.versionNumber}
          expectedUpdatedAt={resume?.updated_at ?? ''}
          onRestored={handleRestored}
          onRefresh={() => void loadData()}
        />
      )}
      {comparison && (
        <VersionComparison
          open={comparison !== null}
          onClose={() => setComparison(null)}
          resumeId={id}
          base={comparison.base}
          target={comparison.target}
        />
      )}
    </div>
  )
}

function LoadingState() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-10" aria-busy="true">
      {[1, 2, 3].map((index) => (
        <div key={index} className="rounded-lg border border-border-hairline bg-pure-white p-4">
          <div className="h-4 w-3/4 animate-pulse bg-border-hairline/50 mb-3 rounded-md" />
          <div className="h-3 w-1/2 animate-pulse bg-border-hairline/50" />
        </div>
      ))}
    </div>
  )
}

function EmptySelection() {
  return (
    <section className="rounded-lg border border-border-hairline bg-pure-white p-6 text-center">
      <Clock className="mx-auto h-8 w-8 text-secondary-text mb-2" aria-hidden="true" />
      <h2 className="font-headline text-lg text-deep-evergreen">Select a version</h2>
      <p className="mt-2 text-sm text-secondary-text">
        Click a version in the timeline to inspect its contents.
      </p>
    </section>
  )
}
