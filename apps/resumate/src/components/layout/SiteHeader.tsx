import { useState } from 'react'
import { BrandMark } from '../BrandMark'
import { Icon } from '../Icon'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../lib/routes'

const primaryLinkClass =
  'font-body text-body-sm font-medium text-secondary-text hover:text-deep-evergreen transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm'

const mobileLinkClass =
  'py-2 font-body text-body-md text-main-text border-b border-border-hairline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm'

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { status } = useAuth()

  const closeMenu = () => setMenuOpen(false)

  return (
    <header
      id="site-header"
      className="sticky top-0 z-40 bg-warm-off-white/95 backdrop-blur-sm border-b border-border-hairline transition-colors duration-150"
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
        <a
          href={ROUTES.landing}
          onClick={closeMenu}
          className="inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
        >
          <BrandMark />
          <span className="font-headline text-title-md tracking-tight text-deep-evergreen font-bold">
            resumate
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-gutter-xl"
        >
          <a href="#create" className={primaryLinkClass}>
            Product
          </a>
          <a href="#understand" className={primaryLinkClass}>
            Features
          </a>
          <a href="#identity" className={primaryLinkClass}>
            About
          </a>
          {status === 'authenticated' ? (
            <a
              href={ROUTES.session}
              className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              Dashboard
            </a>
          ) : (
            <>
              <a href={ROUTES.login} className={primaryLinkClass}>
                Sign in
              </a>
              <a
                href={ROUTES.register}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
              >
                Get started
              </a>
            </>
          )}
        </nav>

        <button
          id="mobile-menu-btn"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md bg-pure-white border border-border-hairline text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <Icon name={menuOpen ? 'close' : 'menu'} className="text-title-md" />
        </button>
      </div>

      <div
        id="mobile-menu"
        className={`${menuOpen ? '' : 'hidden'} md:hidden border-t border-border-hairline bg-pure-white px-gutter-md py-gutter-md`}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col gap-gutter-sm">
          <a href="#create" onClick={closeMenu} className={mobileLinkClass}>
            Product
          </a>
          <a href="#understand" onClick={closeMenu} className={mobileLinkClass}>
            Features
          </a>
          <a href="#identity" onClick={closeMenu} className={mobileLinkClass}>
            About
          </a>
          {status === 'authenticated' ? (
            <a
              href={ROUTES.session}
              onClick={closeMenu}
              className="mt-2 inline-flex items-center justify-center w-full px-gutter-lg py-3 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg"
            >
              Dashboard
            </a>
          ) : (
            <>
              <a
                href={ROUTES.login}
                onClick={closeMenu}
                className="py-2 font-body text-body-md text-main-text"
              >
                Sign in
              </a>
              <a
                href={ROUTES.register}
                onClick={closeMenu}
                className="mt-2 inline-flex items-center justify-center w-full px-gutter-lg py-3 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg"
              >
                Get started
              </a>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
