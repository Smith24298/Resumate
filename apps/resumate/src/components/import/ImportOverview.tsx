import { CheckCircle2, AlertCircle } from 'lucide-react'
import type { ResumeImportResponse } from '../../types/resumeImport'
import { countSelected } from './reviewState'
import { countWarnings } from './importHelpers'

interface ImportOverviewProps {
  review: ResumeImportResponse
}

export function ImportOverview({ review }: ImportOverviewProps) {
  const counts = countSelected(review)
  const warningCount = countWarnings(review.sections)

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border-hairline bg-pure-white p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-secondary-text">
            Sections detected
          </p>
          <p className="mt-1 font-headline text-lg font-semibold text-deep-evergreen">
            {review.sections.length}
          </p>
        </div>

        <div className="rounded-xl border border-border-hairline bg-pure-white p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-secondary-text">
            Items detected
          </p>
          <p className="mt-1 font-headline text-lg font-semibold text-deep-evergreen">
            {counts.entries}
          </p>
        </div>

        <div className="rounded-xl border border-border-hairline bg-pure-white p-4 flex items-center gap-2">
          {warningCount > 0 ? (
            <>
              <AlertCircle className="h-5 w-5 text-amber-700" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-amber-700">
                  Extraction notes
                </p>
                <p className="mt-1 font-headline text-lg font-semibold text-deep-evergreen">
                  {warningCount}
                </p>
              </div>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-5 w-5 text-primary-teal" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-secondary-text">
                  Extraction notes
                </p>
                <p className="mt-1 font-headline text-lg font-semibold text-deep-evergreen">
                  None
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="mt-4 text-sm text-secondary-text">
        {counts.fields} of {counts.entries} items selected for import.
      </p>
    </div>
  )
}
