import { BrandMark } from '../BrandMark'
import { ROUTES } from '../../lib/routes'

const footerLinkClass =
  'hover:text-deep-evergreen transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm'

export function SiteFooter() {
  return (
    <footer className="bg-warm-off-white border-t border-border-hairline py-gutter-xl">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-1.5">
          <a
            href={ROUTES.landing}
            className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            <BrandMark size={22} />
            <span className="font-headline text-title-md font-bold text-deep-evergreen">
              resumate
            </span>
          </a>
          <p className="font-body text-body-sm text-secondary-text">
            Your professional story deserves better tools.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-gutter-lg font-body text-body-sm text-secondary-text"
        >
          <a href="#create" className={footerLinkClass}>
            Product
          </a>
          <a href="#understand" className={footerLinkClass}>
            Features
          </a>
          <a href="#identity" className={footerLinkClass}>
            About
          </a>
          <a href="#cta" className={footerLinkClass}>
            Privacy
          </a>
          <a href="#cta" className={footerLinkClass}>
            Terms
          </a>
          <a href="mailto:hello@resumate.app" className={footerLinkClass}>
            Contact
          </a>
        </nav>

        <span className="font-body text-body-sm text-secondary-text">
          © 2026 Resumate
        </span>
      </div>
    </footer>
  )
}
