import { Icon } from '../Icon'

export function FinalCtaSection() {
  return (
    <section id="cta" className="scroll-mt-20 bg-deep-evergreen text-on-deep-evergreen py-section">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl">
        <div className="max-w-3xl flex flex-col items-start gap-gutter-lg">
          <span className="font-mono text-mono-sm uppercase tracking-wider text-fresh-mint">
            RESUMATE WORKSPACE
          </span>
          <h2 className="font-headline text-display-xl-mobile md:text-display-xl text-on-deep-evergreen text-balance">
            Put your best work forward.
          </h2>
          <p className="font-body text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
            Create a professional story that reflects what you can do.
          </p>
          <a
            href="#create"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-4 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fresh-mint focus-visible:ring-offset-2 focus-visible:ring-offset-deep-evergreen"
          >
            Start with Resumate
            <Icon name="arrow_forward" className="text-title-md" />
          </a>
        </div>
      </div>
    </section>
  )
}
