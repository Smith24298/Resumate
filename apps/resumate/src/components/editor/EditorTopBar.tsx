// Editor chrome: title, save indicator, undo/redo, template switch, and JSON /
// PDF export. PDF export sends validated unsaved state so the file matches what
// the user currently sees.
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, FileDown, History, LayoutTemplate, Loader2, Redo2, Share2, Undo2 } from 'lucide-react'
import { downloadBlob, downloadJson, safeFileName } from '../../lib/download'
import { PATHS } from '../../lib/routes'
import { getValidatedDocument } from '../../model/validation'
import { resumeApi } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { useToast } from '../ui/toastContext'
import { useDocumentStore } from '../../store/documentStore'
import { cn } from '../../lib/cn'
import { useTemplates } from '../../hooks/useTemplates'
import { templateSelectionSlug } from '../preview/templates/registry'
import { SaveStatus } from './SaveStatus'
import { TitleInput } from './TitleInput'

export function EditorTopBar({ resumeId }: { resumeId: string }) {
  const doc = useDocumentStore((state) => state.doc)
  const history = useDocumentStore((state) => state.history)
  const future = useDocumentStore((state) => state.future)
  const undo = useDocumentStore((state) => state.undo)
  const redo = useDocumentStore((state) => state.redo)
  const setTemplate = useDocumentStore((state) => state.setTemplate)
  const validate = useDocumentStore((state) => state.validate)
  const { showToast } = useToast()
  const { templates, status: templatesStatus } = useTemplates()
  const [exportingPdf, setExportingPdf] = useState(false)
  const navigate = useNavigate()

  const validated = useMemo(() => (doc ? getValidatedDocument(doc) : null), [doc])
  const templateSlug = templateSelectionSlug(doc?.template.id)

  const iconButton =
    'rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-30 disabled:cursor-not-allowed'

  const handleDownloadPdf = async () => {
    if (exportingPdf) return
    if (!validated) {
      // Surface validation errors so the user knows what to fix before export.
      validate()
      return
    }
    setExportingPdf(true)
    try {
      const { blob, filename } = await resumeApi.exportPdf(resumeId, {
        title: validated.meta.title,
        content: validated as unknown as Record<string, unknown>,
      })
      const fallback = `${safeFileName(validated.meta.title)}.pdf`
      downloadBlob(blob, filename || fallback)
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not generate the PDF. Please try again.'
      showToast({ message })
    } finally {
      setExportingPdf(false)
    }
  }

  return (
    <header className="flex h-14 shrink-0 flex-nowrap items-center gap-2 overflow-x-auto border-b border-border-hairline bg-pure-white px-3 sm:gap-3 sm:px-4">
      <Link
        to={PATHS.dashboard}
        aria-label="Back to dashboard"
        className="rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>

      {doc && <TitleInput resumeId={resumeId} title={doc.meta.title} />}

      <SaveStatus className="ml-auto" />

      <button
        type="button"
        onClick={() => navigate(PATHS.resumeVersionHistory(resumeId))}
        title="View version history for this resume"
        aria-label="Version history"
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <History className="h-3.5 w-3.5" />
        History
      </button>

      <button
        type="button"
        onClick={() => navigate(PATHS.resumeShares(resumeId))}
        title="Manage share links for this resume"
        aria-label="Share links"
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <Share2 className="h-3.5 w-3.5" />
        Share
      </button>

      <div className="flex items-center gap-1" role="group" aria-label="Undo and redo">
        <button type="button" onClick={undo} disabled={history.length === 0} aria-label="Undo" className={iconButton}>
          <Undo2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={redo} disabled={future.length === 0} aria-label="Redo" className={iconButton}>
          <Redo2 className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label="Template">
        <LayoutTemplate className="hidden h-3.5 w-3.5 text-secondary-text sm:block" aria-hidden="true" />
        <div className="inline-flex rounded border border-border-hairline bg-warm-off-white p-0.5">
          {templatesStatus === 'loading' && (
            <span className="px-2 py-1 text-xs text-secondary-text">Loading templates…</span>
          )}
          {templatesStatus === 'error' && (
            <span className="px-2 py-1 text-xs text-amber-accent" role="status">
              Templates unavailable
            </span>
          )}
          {templates.map((template) => (
            <button
              key={template.slug}
              type="button"
              onClick={() => setTemplate(template.slug)}
              aria-pressed={templateSlug === template.slug}
              title={template.description}
              className={cn(
                'whitespace-nowrap rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                templateSlug === template.slug
                  ? 'bg-pure-white text-primary-teal shadow-xs'
                  : 'text-secondary-text hover:text-primary-teal',
              )}
            >
              {template.name}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!validated}
        title={validated ? 'Download this resume as JSON' : 'Fix validation errors before exporting'}
        onClick={() => {
          if (!validated) {
            validate()
            return
          }
          downloadJson(validated, `${safeFileName(validated.meta.title)}.json`)
        }}
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Download className="h-3.5 w-3.5" />
        Export JSON
      </button>

      <button
        type="button"
        onClick={() => void handleDownloadPdf()}
        disabled={!validated || exportingPdf}
        aria-busy={exportingPdf}
        title={
          exportingPdf
            ? 'Generating PDF...'
            : validated
              ? 'Download this resume as a PDF'
              : 'Fix validation errors before exporting'
        }
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-40"
      >
        {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
        {exportingPdf ? 'Generating PDF...' : 'Download PDF'}
      </button>

    </header>
  )
}
