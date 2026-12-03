import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download, FileCode2, FileDown, LayoutTemplate, Redo2, Undo2 } from 'lucide-react'
import { downloadJson, downloadText, safeFileName } from '../../lib/download'
import { generateLatex } from '../../model/latex'
import { PATHS } from '../../lib/routes'
import { getValidatedDocument } from '../../model/validation'
import { useDocumentStore } from '../../store/documentStore'
import { cn } from '../../lib/cn'
import { SaveStatus } from './SaveStatus'
import { TitleInput } from './TitleInput'

export function EditorTopBar({ resumeId }: { resumeId: string }) {
  const doc = useDocumentStore((state) => state.doc)
  const history = useDocumentStore((state) => state.history)
  const future = useDocumentStore((state) => state.future)
  const undo = useDocumentStore((state) => state.undo)
  const redo = useDocumentStore((state) => state.redo)
  const setTemplate = useDocumentStore((state) => state.setTemplate)

  const validated = useMemo(() => (doc ? getValidatedDocument(doc) : null), [doc])
  const templateId = (doc?.template.id ?? 'classic').toLowerCase()

  const handleDownloadLatex = () => {
    if (!doc) return
    try {
      const latex = generateLatex(doc)
      const filename = `${safeFileName(doc.meta.title)}.tex`
      downloadText(latex, filename, 'text/x-tex')
    } catch {
      // generateLatex failure is surfaced in the LaTeX view; silently ignore here
    }
  }

  const iconButton =
    'rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-30 disabled:cursor-not-allowed'

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-hairline bg-pure-white px-3 py-2 sm:px-4">
      <Link
        to={PATHS.dashboard}
        aria-label="Back to dashboard"
        className="rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>

      {doc && <TitleInput resumeId={resumeId} title={doc.meta.title} />}

      <SaveStatus className="ml-auto" />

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
          {(['classic', 'modern'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTemplate(id)}
              aria-pressed={templateId === id}
              className={cn(
                'rounded px-2 py-1 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                templateId === id
                  ? 'bg-pure-white text-primary-teal shadow-xs'
                  : 'text-secondary-text hover:text-primary-teal',
              )}
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!validated}
        title={validated ? 'Download this resume as JSON' : 'Fix validation errors before exporting'}
        onClick={() => {
          if (!validated) return
          downloadJson(validated, `${safeFileName(validated.meta.title)}.json`)
        }}
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Download className="h-3.5 w-3.5" />
        Export JSON
      </button>

      <button
        type="button"
        disabled={!doc}
        title="Download the generated LaTeX source for this resume"
        onClick={handleDownloadLatex}
        className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FileCode2 className="h-3.5 w-3.5" />
        Download LaTeX
      </button>

      <span title="PDF export coming soon">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex cursor-not-allowed items-center gap-1.5 rounded border border-border-hairline bg-warm-off-white px-2.5 py-1.5 text-xs font-medium text-secondary-text opacity-60"
        >
          <FileDown className="h-3.5 w-3.5" />
          Download PDF
        </button>
      </span>

    </header>
  )
}
