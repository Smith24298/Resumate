import { useRef } from 'react'
import { Icon } from '../Icon'
import { useReducedMotion } from '../../hooks/useReducedMotion'

const GALLERY_BUTTON_CLASS =
  'w-10 h-10 rounded-md bg-warm-off-white border border-border-hairline text-deep-evergreen hover:border-primary-teal inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

const GALLERY_CARD_CLASS =
  'snap-start shrink-0 w-[280px] sm:w-[340px] rounded p-gutter-lg flex flex-col justify-between gap-gutter-md shadow-paper focus-within:ring-2 focus-within:ring-primary-teal'

export function IdentitySection() {
  const galleryRef = useRef<HTMLDivElement | null>(null)
  const reducedMotion = useReducedMotion()

  const scrollGallery = (direction: -1 | 1) => {
    galleryRef.current?.scrollBy({
      left: direction * 340,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <section id="identity" className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-section">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg mb-gutter-xl">
          <div className="max-w-2xl flex flex-col gap-gutter-sm">
            <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
              05 / YOUR PROFESSIONAL IDENTITY
            </span>
            <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-evergreen text-balance">
              Your professional identity is bigger than one document.
            </h2>
            <p className="font-body text-body-lg text-secondary-text text-pretty">
              Bring the documents that represent your experience and ambitions together.
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              id="gallery-prev"
              aria-label="Previous document"
              onClick={() => scrollGallery(-1)}
              className={GALLERY_BUTTON_CLASS}
            >
              <Icon name="arrow_back" className="text-title-md" />
            </button>
            <button
              type="button"
              id="gallery-next"
              aria-label="Next document"
              onClick={() => scrollGallery(1)}
              className={GALLERY_BUTTON_CLASS}
            >
              <Icon name="arrow_forward" className="text-title-md" />
            </button>
          </div>
        </div>

        <div
          id="identity-gallery"
          ref={galleryRef}
          tabIndex={0}
          aria-label="Professional document gallery"
          className="flex gap-gutter-lg overflow-x-auto no-scrollbar pb-4 snap-x snap-mandatory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          <article
            className={`${GALLERY_CARD_CLASS} bg-light-surface-container-low border border-border-hairline`}
          >
            <div>
              <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-4">
                <span className="font-mono text-label-sm uppercase text-primary-teal">
                  COVER LETTER
                </span>
                <span className="font-body text-label-sm text-secondary-text">
                  Tailored Narrative
                </span>
              </div>
              <h3 className="font-headline text-title-md text-deep-evergreen mb-2">
                Northstar Infrastructure
              </h3>
              <p className="font-body text-body-sm text-secondary-text leading-relaxed">
                &ldquo;My background in distributed Python services and PostgreSQL optimization
                aligns directly with your platform reliability roadmap...&rdquo;
              </p>
            </div>
            <div className="pt-3 border-t border-border-hairline flex items-center justify-between font-body text-label-sm text-secondary-text">
              <span>1 page · Formal</span>
              <span className="text-primary-teal font-medium">Alex Morgan</span>
            </div>
          </article>

          <article className={`${GALLERY_CARD_CLASS} bg-pure-white border border-border-hairline`}>
            <div>
              <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-4">
                <span className="font-mono text-label-sm uppercase text-primary-teal">
                  PORTFOLIO
                </span>
                <span className="font-body text-label-sm text-secondary-text">Selected Work</span>
              </div>
              <h3 className="font-headline text-title-md text-deep-evergreen mb-3">
                Architecture Case Studies
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-sm bg-warm-off-white border border-border-hairline">
                  <span className="font-mono text-label-sm text-primary-teal block">01</span>
                  <span className="font-body text-label-md text-deep-evergreen">QueryPulse</span>
                </div>
                <div className="p-2.5 rounded-sm bg-warm-off-white border border-border-hairline">
                  <span className="font-mono text-label-sm text-primary-teal block">02</span>
                  <span className="font-body text-label-md text-deep-evergreen">EdgeGate</span>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-border-hairline flex items-center justify-between font-body text-label-sm text-secondary-text">
              <span>4 projects · Grid</span>
              <span className="text-primary-teal font-medium">Updated Oct 2026</span>
            </div>
          </article>

          <article
            className={`${GALLERY_CARD_CLASS} bg-pure-white border border-border-hairline overflow-hidden p-0 gap-0`}
          >
            <div className="bg-deep-evergreen text-on-deep-evergreen p-gutter-lg">
              <span className="font-mono text-label-sm uppercase text-fresh-mint block mb-1">
                PROJECT SUMMARY
              </span>
              <h3 className="font-headline text-title-md">Distributed Rate Limiter</h3>
              <p className="font-body text-body-sm text-dark-on-surface-variant mt-1">
                Technical brief &amp; system design outcomes
              </p>
            </div>
            <div className="p-gutter-lg flex flex-col gap-2">
              <p className="font-body text-body-sm text-main-text">
                Documented trade-offs between sliding-window counters and token buckets across 14
                edge regions.
              </p>
              <div className="pt-2 border-t border-border-hairline flex items-center justify-between font-body text-label-sm text-secondary-text">
                <span>Architecture Brief</span>
                <span className="text-primary-teal font-medium">2 pages</span>
              </div>
            </div>
          </article>

          <article
            className={`${GALLERY_CARD_CLASS} bg-soft-mint/35 border border-border-hairline`}
          >
            <div>
              <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-4">
                <span className="font-mono text-label-sm uppercase text-deep-evergreen">
                  CAREER PROFILE
                </span>
                <span className="font-body text-label-sm text-secondary-text">Executive Bio</span>
              </div>
              <h3 className="font-headline text-title-md text-deep-evergreen mb-2">
                Speaking &amp; Publications
              </h3>
              <ul className="space-y-1.5 font-body text-body-sm text-main-text">
                <li>· &ldquo;Predictable Latency in Multi-Tenant Postgres&rdquo;</li>
                <li>· Bay Area Systems Meetup Speaker</li>
                <li>· Open-source maintainer (QueryPulse)</li>
              </ul>
            </div>
            <div className="pt-3 border-t border-border-hairline flex items-center justify-between font-body text-label-sm text-secondary-text">
              <span>Public Profile</span>
              <span className="text-deep-evergreen font-medium">Shareable</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
