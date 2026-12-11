import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { BrandMark } from '../BrandMark'
import { useAuth } from '../../hooks/useAuth'
import { PATHS } from '../../lib/routes'
import { cn } from '../../lib/cn'

const NAV_LINKS = [
  { href: '#workspace', label: 'Product' },
  { href: '#assist', label: 'AI assist' },
  { href: '#manage', label: 'Documents' },
] as const

const linkClass =
  'group relative inline-flex items-center py-1 font-body text-label-lg font-medium text-secondary-text transition-colors hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 focus-visible:ring-offset-warm-off-white rounded-sm'

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { status } = useAuth()
  const { scrollY } = useScroll()

  useMotionValueEvent(scrollY, 'change', (value) => {
    setScrolled(value > 12)
  })

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300',
        scrolled
          ? 'border-border-hairline bg-warm-off-white/90 shadow-[0_1px_0_rgba(16,47,42,0.04)] backdrop-blur-md'
          : 'border-transparent bg-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-gutter-md px-gutter-md md:px-gutter-xl">
        <a
          href={PATHS.landing}
          onClick={closeMenu}
          className="group inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <BrandMark size={28} />
          <span className="font-headline text-title-md font-bold tracking-tight text-deep-evergreen">
            resumate
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className={linkClass}>
              {link.label}
              <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-primary-teal transition-transform duration-300 ease-surface-enter group-hover:scale-x-100" />
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-gutter-lg md:flex">
          {status === 'authenticated' ? (
            <motion.a
              href={PATHS.dashboard}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center gap-1.5 rounded-md bg-deep-evergreen px-4 py-2.5 font-body text-label-lg text-on-deep-evergreen transition-colors hover:bg-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              Open dashboard
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </motion.a>
          ) : (
            <>
              <a href={PATHS.login} className={linkClass}>
                Sign in
              </a>
              <motion.a
                href={PATHS.register}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary-teal px-4 py-2.5 font-body text-label-lg text-on-primary-teal transition-colors hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
              >
                Get started
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </motion.a>
            </>
          )}
        </div>

        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-menu"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border-hairline bg-pure-white text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal md:hidden"
        >
          {menuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.div
            id="landing-mobile-menu"
            key="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-border-hairline bg-pure-white md:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-1 px-gutter-md py-gutter-md"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between border-b border-border-hairline py-3 font-body text-body-md text-main-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                >
                  {link.label}
                  <ArrowUpRight className="h-4 w-4 text-secondary-text" aria-hidden="true" />
                </a>
              ))}

              <div className="mt-3 flex flex-col gap-2">
                {status === 'authenticated' ? (
                  <a
                    href={PATHS.dashboard}
                    onClick={closeMenu}
                    className="inline-flex items-center justify-center rounded-md bg-deep-evergreen px-4 py-3 font-body text-label-lg text-on-deep-evergreen"
                  >
                    Open dashboard
                  </a>
                ) : (
                  <>
                    <a
                      href={PATHS.login}
                      onClick={closeMenu}
                      className="inline-flex items-center justify-center rounded-md border border-border-hairline px-4 py-3 font-body text-label-lg text-main-text"
                    >
                      Sign in
                    </a>
                    <a
                      href={PATHS.register}
                      onClick={closeMenu}
                      className="inline-flex items-center justify-center rounded-md bg-primary-teal px-4 py-3 font-body text-label-lg text-on-primary-teal"
                    >
                      Get started
                    </a>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
