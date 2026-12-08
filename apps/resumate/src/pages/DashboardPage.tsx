// Dashboard orchestrates repository reads and resume lifecycle actions
// (create/import/duplicate/delete/export). Presentational cards and the toolbar
// stay separate; this page owns loading, error and filtering state.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CircleUserRound, Plus, RotateCw } from 'lucide-react'
import { BrandMark } from '../components/BrandMark'
import { DashboardToolbar, type SortMode } from '../components/dashboard/DashboardToolbar'
import { EmptyState } from '../components/dashboard/EmptyState'
import { NewResumeDialog } from '../components/dashboard/NewResumeDialog'
import { ResumeCard } from '../components/dashboard/ResumeCard'
import { ResumeRow } from '../components/dashboard/ResumeRow'
import { ResumeCardSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/toastContext'
import {
  loadViewPreference,
  saveViewPreference,
  type ViewMode,
} from '../data/viewPreference'
import { useRepository } from '../data/repositoryContextCore'
import type { ResumeSummary } from '../data/repository'
import { downloadJson, safeFileName } from '../lib/download'
import { PATHS } from '../lib/routes'
import { getValidatedDocument } from '../model/validation'

type LoadState = 'loading' | 'ready' | 'error'
type CreationOption = 'blank' | 'sample' | 'import'

export function DashboardPage() {
  const { repository } = useRepository()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [summaries, setSummaries] = useState<ResumeSummary[]>([])
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('updated')
  const [view, setViewState] = useState<ViewMode>(() => loadViewPreference())
  const [dialogChoice, setDialogChoice] = useState<CreationOption | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    document.title = 'Your resumes — Resumate'
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  const refresh = useCallback(async () => {
    try {
      setSummaries(await repository.list())
      setLoadError(null)
      setLoadState('ready')
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Could not load your resumes')
      setLoadState('error')
    }
  }, [repository])

  useEffect(() => {
    // Initial repository read; all state updates happen after the async boundary.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  const setView = (next: ViewMode) => {
    setViewState(next)
    saveViewPreference(next)
  }

  const openDialog = (choice: CreationOption | null = null) => {
    setDialogChoice(choice)
    setDialogOpen(true)
  }

  const createDirectly = async (from: 'blank' | 'sample') => {
    try {
      const document = await repository.create({ from })
      navigate(PATHS.resume(document.id))
    } catch (cause) {
      showToast({ message: cause instanceof Error ? cause.message : 'Could not create resume' })
    }
  }

  const duplicate = async (id: string) => {
    try {
      await repository.duplicate(id)
      await refresh()
      showToast({ message: 'Resume duplicated' })
    } catch (cause) {
      showToast({ message: cause instanceof Error ? cause.message : 'Could not duplicate resume' })
    }
  }

  const remove = async (id: string) => {
    try {
      await repository.remove(id)
      await refresh()
      showToast({ message: 'Resume deleted' })
    } catch (cause) {
      showToast({ message: cause instanceof Error ? cause.message : 'Could not delete resume' })
    }
  }

  const exportResume = async (id: string) => {
    try {
      const document = await repository.get(id)
      if (!document) {
        showToast({ message: 'Resume not found' })
        return
      }
      const validated = getValidatedDocument(document)
      if (!validated) {
        showToast({ message: 'Fix validation errors before exporting' })
        return
      }
      downloadJson(validated, `${safeFileName(validated.meta.title)}.json`)
    } catch (cause) {
      showToast({ message: cause instanceof Error ? cause.message : 'Could not export resume' })
    }
  }

  const visible = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase()
    const filtered = needle
      ? summaries.filter((summary) => summary.title.toLowerCase().includes(needle))
      : [...summaries]

    return filtered.sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title)
      const key = sort === 'created' ? 'createdAt' : 'updatedAt'
      return Date.parse(b[key]) - Date.parse(a[key])
    })
  }, [summaries, debouncedQuery, sort])

  const rowProps = {
    onChanged: () => void refresh(),
    onDuplicate: (id: string) => void duplicate(id),
    onDelete: (id: string) => void remove(id),
    onExport: (id: string) => void exportResume(id),
  }

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <BrandMark size={28} />
            <span className="font-headline text-lg font-bold tracking-tight text-deep-evergreen">resumate</span>
          </div>
          <Link
            to={PATHS.profile}
            className="inline-flex items-center gap-2 rounded-md border border-border-hairline px-2.5 py-1.5 text-xs text-secondary-text transition-colors hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <CircleUserRound className="h-4 w-4" />
            <span className="hidden sm:inline">Account</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-headline text-3xl text-deep-evergreen">Your resumes</h1>
            <p className="mt-1 text-sm text-secondary-text">
              {loadState === 'ready' ? `${summaries.length} resume${summaries.length === 1 ? '' : 's'}` : 'Loading resumes'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openDialog()}
            className="hidden rounded-md bg-primary-teal px-4 py-2.5 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal sm:inline-flex sm:items-center sm:gap-2"
          >
            <Plus className="h-4 w-4" />
            New resume
          </button>
        </div>

        {loadState === 'ready' && summaries.length > 0 && (
          <div className="mt-6">
            <DashboardToolbar
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              view={view}
              onViewChange={setView}
            />
          </div>
        )}

        <div className="mt-6">
          {loadState === 'loading' && (
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
              aria-busy="true"
              aria-label="Loading resumes"
            >
              {Array.from({ length: 6 }, (_, index) => (
                <ResumeCardSkeleton key={index} />
              ))}
            </div>
          )}

          {loadState === 'error' && (
            <div className="rounded-lg border border-border-hairline bg-pure-white px-6 py-12 text-center">
              <p className="font-headline text-lg text-deep-evergreen">Could not load your resumes</p>
              <p className="mt-1 text-sm text-secondary-text">{loadError}</p>
              <button
                type="button"
                onClick={() => {
                  setLoadState('loading')
                  void refresh()
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-md border border-primary-teal px-3 py-2 text-sm font-medium text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          {loadState === 'ready' && summaries.length === 0 && (
            <EmptyState
              onCreateBlank={() => void createDirectly('blank')}
              onCreateSample={() => void createDirectly('sample')}
              onImport={() => openDialog('import')}
            />
          )}

          {loadState === 'ready' && summaries.length > 0 && visible.length === 0 && (
            <div className="rounded-lg border border-border-hairline bg-pure-white px-6 py-12 text-center">
              <p className="font-headline text-lg text-deep-evergreen">
                No resumes match &ldquo;{debouncedQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-4 rounded-md border border-primary-teal px-3 py-2 text-sm font-medium text-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
              >
                Clear search
              </button>
            </div>
          )}

          {loadState === 'ready' && visible.length > 0 && view === 'grid' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visible.map((summary) => (
                <ResumeCard key={summary.id} summary={summary} {...rowProps} />
              ))}
            </div>
          )}

          {loadState === 'ready' && visible.length > 0 && view === 'list' && (
            <div className="space-y-2">
              {visible.map((summary) => (
                <ResumeRow key={summary.id} summary={summary} {...rowProps} />
              ))}
            </div>
          )}
        </div>
      </main>

      <button
        type="button"
        onClick={() => openDialog()}
        aria-label="New resume"
        className="fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary-teal text-on-primary-teal shadow-paper hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal sm:hidden"
      >
        <Plus className="h-5 w-5" />
      </button>

      <NewResumeDialog
        key={dialogChoice ?? 'default'}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        initialChoice={dialogChoice === 'import' ? 'import' : undefined}
      />
    </div>
  )
}
