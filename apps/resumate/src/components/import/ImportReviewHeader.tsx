import { ArrowLeft, FileText, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ResumeImportResponse } from '../../types/resumeImport'
import { PATHS } from '../../lib/routes'

interface ImportReviewHeaderProps {
  review: ResumeImportResponse
  loading: boolean
  onBack: () => void
}

export function ImportReviewHeader({
  review,
  loading,
  onBack,
}: ImportReviewHeaderProps) {
  return (
    <header className="border-b border-border-hairline bg-pure-white sticky top-0 z-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={PATHS.dashboard}
              onClick={onBack}
              className="inline-flex items-center gap-2 text-sm text-secondary-text hover:text-primary-teal"
            >
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-secondary-text">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 text-secondary-text" aria-hidden="true" />
              )}
              <span className="text-sm">
                {review.source.filename}
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 py-6 sm:py-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-teal">
            Review your resume
          </p>
          <h1 className="mt-1 font-headline text-2xl font-bold tracking-tight text-deep-evergreen sm:text-3xl">
            Review extracted information
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-secondary-text">
            We extracted information from your file. Check the details below, choose what to
            include, then create your resume.
          </p>
        </div>
      </div>
    </header>
  )
}
