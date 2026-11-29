import { useState } from 'react'
import { Icon } from '../Icon'
import { cn } from '../../lib/cn'

type Segment = { text: string; highlight?: boolean }
type ImproveExample = {
  label: string
  before: string
  after: Segment[]
  note: string
}

const EXAMPLES: ImproveExample[] = [
  {
    label: '01 / Backend Ownership',
    before: 'Worked on backend APIs and database operations.',
    after: [
      { text: 'Designed and developed', highlight: true },
      { text: ' backend APIs and ' },
      { text: 'optimized', highlight: true },
      { text: ' database operations ' },
      { text: 'for application performance', highlight: true },
      { text: '.' },
    ],
    note: 'Replaces passive "Worked on" with concrete ownership ("Designed and developed") and connects database work to a clear engineering outcome.',
  },
  {
    label: '02 / Query Performance',
    before: 'Helped make database queries faster for customers.',
    after: [
      { text: 'Redesigned PostgreSQL indexing and partitioning', highlight: true },
      { text: ', ' },
      { text: 'reducing p95 read latency by 42%', highlight: true },
      { text: ' across multi-tenant workloads.' },
    ],
    note: 'Specifies the exact technical mechanism (indexing and partitioning) and replaces vague "faster" with a verifiable latency metric.',
  },
]

const BUTTON_BASE =
  'improve-btn px-3 py-1.5 rounded-sm font-mono text-label-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'
const BUTTON_ACTIVE = 'bg-deep-evergreen text-on-deep-evergreen'
const BUTTON_INACTIVE =
  'bg-warm-off-white border border-border-hairline text-secondary-text hover:text-deep-evergreen'

export function ImproveSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const example = EXAMPLES[activeIndex]

  return (
    <section id="improve" className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-section">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-7 order-2 lg:order-1 flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {EXAMPLES.map((item, index) => (
                <button
                  key={item.label}
                  type="button"
                  data-improve-idx={index}
                  aria-pressed={activeIndex === index}
                  onClick={() => setActiveIndex(index)}
                  className={cn(BUTTON_BASE, activeIndex === index ? BUTTON_ACTIVE : BUTTON_INACTIVE)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="bg-warm-off-white border border-border-hairline rounded-md p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg shadow-paper">
              <div className="bg-pure-white border border-border-hairline rounded p-gutter-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-label-sm uppercase text-secondary-text">
                    Original Bullet
                  </span>
                  <span className="font-body text-label-sm text-secondary-text">
                    Passive · Unspecified scope
                  </span>
                </div>
                <p
                  id="improve-before"
                  className="font-body text-body-md text-secondary-text line-through decoration-border-hairline"
                >
                  {example.before}
                </p>
              </div>

              <div className="bg-pure-white border border-primary-teal rounded p-gutter-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-label-sm uppercase text-primary-teal">
                    Revised Version
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-soft-mint text-on-soft-mint font-body text-label-sm">
                    Clearer ownership
                  </span>
                </div>
                <p id="improve-after" className="font-body text-body-lg text-deep-evergreen leading-relaxed">
                  {example.after.map((segment, index) =>
                    segment.highlight ? (
                      <mark
                        key={index}
                        className="px-1 py-0.5 rounded-sm bg-soft-mint text-deep-evergreen font-medium"
                      >
                        {segment.text}
                      </mark>
                    ) : (
                      <span key={index}>{segment.text}</span>
                    ),
                  )}
                </p>
              </div>

              <div className="flex items-start gap-3 pt-1">
                <Icon name="edit_note" className="text-primary-teal text-title-md mt-0.5" />
                <div>
                  <span className="font-body text-label-md text-deep-evergreen block mb-0.5">
                    Why this is stronger
                  </span>
                  <p id="improve-note" className="font-body text-body-sm text-secondary-text">
                    {example.note}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 flex flex-col gap-gutter-md">
            <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
              03 / IMPROVE
            </span>
            <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-evergreen text-balance">
              Don&apos;t rewrite your story. Make it stronger.
            </h2>
            <p className="font-body text-body-lg text-secondary-text text-pretty">
              Get meaningful suggestions that help you communicate your experience more clearly.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
