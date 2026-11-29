import type { ReactNode } from 'react'
import { BrandMark } from '../BrandMark'
import { Icon } from '../Icon'
import { ROUTES } from '../../lib/routes'
import { AuthShowcase, type AuthShowcaseVariant } from './AuthShowcase'

type AuthShellProps = {
  variant: AuthShowcaseVariant
  children: ReactNode
}

export function AuthShell({ variant, children }: AuthShellProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-6 flex flex-col justify-between px-gutter-md sm:px-gutter-xl py-gutter-lg bg-warm-off-white">
        <header className="w-full max-w-md mx-auto flex items-center justify-between gap-gutter-md">
          <a
            href={ROUTES.landing}
            className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            <BrandMark size={26} />
            <span className="font-headline text-title-md tracking-tight text-deep-evergreen font-bold">
              resumate
            </span>
          </a>
          <a
            href={ROUTES.landing}
            className="inline-flex items-center gap-1.5 font-body text-body-sm font-medium text-secondary-text hover:text-deep-evergreen transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-sm"
          >
            <Icon name="arrow_back" className="text-body-md" />
            <span>Back to home</span>
          </a>
        </header>

        <main className="w-full max-w-md mx-auto py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-md">
          {children}
        </main>

        <footer className="w-full max-w-md mx-auto flex items-center justify-between font-body text-label-sm text-secondary-text">
          <span>© 2026 Resumate</span>
          <div className="flex items-center gap-gutter-md">
            <a href="#privacy" className="hover:text-deep-evergreen transition-colors">
              Privacy
            </a>
            <a href="#terms" className="hover:text-deep-evergreen transition-colors">
              Terms
            </a>
          </div>
        </footer>
      </div>

      <AuthShowcase variant={variant} />
    </div>
  )
}
