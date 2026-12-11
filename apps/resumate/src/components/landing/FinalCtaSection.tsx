import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { PATHS } from '../../lib/routes'

export function FinalCtaSection() {
  const { status } = useAuth()
  const authenticated = status === 'authenticated'

  return (
    <section
      id="cta"
      className="relative scroll-mt-20 overflow-hidden bg-deep-evergreen py-20 text-on-deep-evergreen md:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(245,246,242,0.65) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full bg-primary-teal/20 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="max-w-3xl">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-fresh-mint">
            Start with one honest document
          </span>
          <h2 className="mt-4 font-headline text-[38px] leading-[1.02] tracking-[-0.03em] text-on-deep-evergreen text-balance sm:text-[54px]">
            Put your best work forward.
          </h2>
          <p className="mt-5 max-w-xl font-body text-body-lg leading-relaxed text-dark-on-surface-variant text-pretty">
            Build a resume that reflects what you have actually done — then adapt it, export it,
            and keep it ready for the next conversation.
          </p>

          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <motion.a
              href={authenticated ? PATHS.dashboard : PATHS.register}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary-teal px-6 py-3.5 font-body text-label-lg text-on-primary-teal transition-colors hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fresh-mint focus-visible:ring-offset-2 focus-visible:ring-offset-deep-evergreen"
            >
              {authenticated ? 'Open your workspace' : 'Create your first resume'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.a>
            {!authenticated && (
              <a
                href={PATHS.login}
                className="inline-flex items-center justify-center rounded-md border border-on-deep-evergreen/25 px-6 py-3.5 font-body text-label-lg text-on-deep-evergreen transition-colors hover:border-fresh-mint hover:text-fresh-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fresh-mint focus-visible:ring-offset-2 focus-visible:ring-offset-deep-evergreen"
              >
                Sign in
              </a>
            )}
          </div>

          <p className="mt-6 font-body text-[11.5px] text-dark-on-surface-variant">
            Free to start · Your documents stay private to your account · Export any time
          </p>
        </div>
      </div>
    </section>
  )
}
