import { FileJson, FileText, Sparkles } from 'lucide-react'

export interface EmptyStateProps {
  onCreateBlank: () => void
  onCreateSample: () => void
  onImport: () => void
}

export function EmptyState({ onCreateBlank, onCreateSample, onImport }: EmptyStateProps) {
  const optionClass =
    'flex flex-col items-start gap-2 rounded-lg border border-border-hairline bg-pure-white p-4 text-left transition-colors hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

  return (
    <section className="mx-auto max-w-3xl rounded-lg border border-border-hairline bg-pure-white px-6 py-12 text-center sm:py-16">
      <h2 className="font-headline text-2xl text-deep-evergreen">No resumes yet</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-secondary-text">
        Begin with a clean page, explore the editor with sample content, or bring a resume you already have.
      </p>
      <div className="mt-8 grid gap-3 text-left sm:grid-cols-3">
        <button type="button" onClick={onCreateBlank} className={optionClass}>
          <FileText className="h-5 w-5 text-primary-teal" />
          <span className="font-headline text-sm font-semibold text-deep-evergreen">Blank</span>
          <span className="text-xs text-secondary-text">A personal-info section to build on.</span>
        </button>
        <button type="button" onClick={onCreateSample} className={optionClass}>
          <Sparkles className="h-5 w-5 text-primary-teal" />
          <span className="font-headline text-sm font-semibold text-deep-evergreen">Start with sample</span>
          <span className="text-xs text-secondary-text">See the editor with a finished example.</span>
        </button>
        <button type="button" onClick={onImport} className={optionClass}>
          <FileJson className="h-5 w-5 text-primary-teal" />
          <span className="font-headline text-sm font-semibold text-deep-evergreen">Import from JSON</span>
          <span className="text-xs text-secondary-text">Use a resume file you exported earlier.</span>
        </button>
      </div>
    </section>
  )
}
