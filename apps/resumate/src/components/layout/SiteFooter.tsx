import { ArrowUpRight } from 'lucide-react'
import { BrandMark } from '../BrandMark'
import { PATHS } from '../../lib/routes'

const footerLinkClass =
  'inline-flex items-center gap-1 font-body text-body-sm text-secondary-text transition-colors hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 rounded-sm'

export function SiteFooter() {
  return (
    <footer className="border-t border-border-hairline bg-warm-off-white">
      <div className="mx-auto max-w-7xl px-gutter-md py-gutter-xl md:px-gutter-xl">
        <div className="flex flex-col gap-gutter-xl md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <a
              href={PATHS.landing}
              className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
            >
              <BrandMark size={24} />
              <span className="font-headline text-title-md font-bold tracking-tight text-deep-evergreen">
                resumate
              </span>
            </a>
            <p className="mt-3 font-body text-body-sm leading-relaxed text-secondary-text">
              A calmer workspace for your resume, and the documents that carry your career
              forward.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-gutter-xl gap-y-gutter-md sm:grid-cols-3">
            <div className="flex flex-col gap-2.5">
              <span className="font-mono text-label-sm uppercase tracking-wider text-secondary-text">
                Product
              </span>
              <a href="#workspace" className={footerLinkClass}>
                Workspace
              </a>
              <a href="#assist" className={footerLinkClass}>
                AI assist
              </a>
              <a href="#manage" className={footerLinkClass}>
                Document library
              </a>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="font-mono text-label-sm uppercase tracking-wider text-secondary-text">
                Documents
              </span>
              <a href="#privacy" className={footerLinkClass}>
                Ownership &amp; privacy
              </a>
              <a href={PATHS.register} className={footerLinkClass}>
                Create an account
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a href={PATHS.login} className={footerLinkClass}>
                Sign in
              </a>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="font-mono text-label-sm uppercase tracking-wider text-secondary-text">
                Contact
              </span>
              <a href="mailto:hello@resumate.app" className={footerLinkClass}>
                hello@resumate.app
              </a>
              <a href="#top" className={footerLinkClass}>
                Back to top
              </a>
            </div>
          </div>
        </div>

        <div className="mt-gutter-xl flex flex-col gap-2 border-t border-border-hairline pt-gutter-md font-body text-label-sm text-secondary-text sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Resumate. Built for considered applications.</span>
          <span className="font-mono text-[11px] uppercase tracking-wider">
            Your documents stay yours.
          </span>
        </div>
      </div>
    </footer>
  )
}
