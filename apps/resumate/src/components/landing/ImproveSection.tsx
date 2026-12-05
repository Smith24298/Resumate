import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Quote } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Reveal } from '../Reveal'

type Segment = { text: string; highlight?: boolean }

type Example = {
  id: string
  label: string
  note: string
  before: string
  after: Segment[]
  changes: string[]
}

const EXAMPLES: Example[] = [
  {
    id: 'ownership',
    label: '01 / Ownership',
    before: 'Worked on backend APIs and database operations.',
    after: [
      { text: 'Designed and developed', highlight: true },
      { text: ' backend APIs and ' },
      { text: 'optimized', highlight: true },
      { text: ' database operations ' },
      { text: 'for application performance', highlight: true },
      { text: '.' },
    ],
    note: 'Replaces passive “Worked on” with concrete ownership and connects database work to a clear engineering outcome.',
    changes: ['Passive → active', 'Vague scope → named work', 'Activity → outcome'],
  },
  {
    id: 'performance',
    label: '02 / Specificity',
    before: 'Helped make database queries faster for customers.',
    after: [
      { text: 'Redesigned PostgreSQL indexing and partitioning', highlight: true },
      { text: ', ' },
      { text: 'reducing p95 read latency by 42%', highlight: true },
      { text: ' across multi-tenant workloads.' },
    ],
    note: 'Names the exact mechanism and replaces “faster” with a verifiable latency metric already supported by the role.',
    changes: ['Mechanism named', 'Metric made verifiable', 'Scope preserved'],
  },
  {
    id: 'clarity',
    label: '03 / Clarity',
    before: 'Responsible for various platform reliability tasks.',
    after: [
      { text: 'Led ' },
      { text: 'platform reliability', highlight: true },
      { text: ' work across ' },
      { text: 'three production services', highlight: true },
      { text: ', including on-call runbooks and incident reviews.' },
    ],
    note: 'Removes “responsible for”, narrows “various” to a countable scope, and keeps the claim within the original experience.',
    changes: ['Ownership clarified', 'Scope counted', 'No new claims'],
  },
]

export function ImproveSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const example = EXAMPLES[activeIndex]

  return (
    <section
      id="improve"
      className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-gutter-xl">
          <Reveal className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-teal">
                03 / Wording with evidence
              </span>
              <span className="rounded-full border border-border-hairline bg-pure-white px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-secondary-text">
                Product preview
              </span>
            </div>
            <h2 className="mt-4 font-headline text-[34px] leading-[1.06] tracking-[-0.02em] text-deep-evergreen text-balance sm:text-[44px]">
              Don&apos;t rewrite your story. Make it legible.
            </h2>
            <p className="mt-5 max-w-lg font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
              The next step is wording help grounded in what you already did: stronger verbs,
              clearer scope, and outcomes drawn from your own experience.
            </p>
            <p className="mt-3 font-body text-[11.5px] leading-relaxed text-secondary-text">
              Wording assistance is in development and is not part of the current release.
            </p>

            <div className="mt-7 flex flex-col gap-3 border-t border-border-hairline pt-5">
              {[
                'The suggestion explains what changed and why.',
                'Facts must already exist in your document.',
                'You accept, edit, or reject every change.',
              ].map((line) => (
                <div key={line} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-soft-mint text-primary-teal">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                  <span className="font-body text-[12.5px] leading-relaxed text-secondary-text">
                    {line}
                  </span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-7">
            <div className="rounded-2xl border border-border-hairline bg-warm-off-white/70 p-3 shadow-paper sm:p-4">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map((item, index) => {
                  const isActive = index === activeIndex
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveIndex(index)}
                      className={cn(
                        'relative rounded-md px-3 py-2 font-mono text-[10.5px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                        isActive
                          ? 'text-on-deep-evergreen'
                          : 'text-secondary-text hover:text-deep-evergreen',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="improve-tab-active"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-deep-evergreen"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  )
                })}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={example.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-3 flex flex-col gap-3"
                >
                  <div className="rounded-xl border border-border-hairline bg-pure-white p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                        Original
                      </span>
                      <span className="font-body text-[10.5px] text-secondary-text">
                        Passive · unspecified scope
                      </span>
                    </div>
                    <p className="mt-2 font-body text-[13px] leading-relaxed text-secondary-text line-through decoration-border-hairline">
                      {example.before}
                    </p>
                  </div>

                  <div className="rounded-xl border border-primary-teal/50 bg-pure-white p-4 shadow-[0_0_0_3px_rgba(23,111,98,0.06)] sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary-teal">
                        Revised
                      </span>
                      <span className="rounded-full bg-soft-mint px-2.5 py-0.5 font-body text-[10.5px] text-on-soft-mint">
                        Evidence preserved
                      </span>
                    </div>
                    <p className="mt-2 font-body text-[14px] leading-relaxed text-deep-evergreen">
                      {example.after.map((segment, index) =>
                        segment.highlight ? (
                          <mark
                            key={index}
                            className="rounded-sm bg-soft-mint px-1 py-0.5 font-medium text-deep-evergreen"
                          >
                            {segment.text}
                          </mark>
                        ) : (
                          <span key={index}>{segment.text}</span>
                        ),
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border-hairline bg-pure-white p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft-mint text-primary-teal">
                        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div>
                        <span className="font-body text-[11px] font-semibold uppercase tracking-wider text-deep-evergreen">
                          Why this is stronger
                        </span>
                        <p className="mt-1 font-body text-[12px] leading-relaxed text-secondary-text">
                          {example.note}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {example.changes.map((change) => (
                            <span
                              key={change}
                              className="inline-flex items-center gap-1 rounded-full border border-border-hairline bg-warm-off-white px-2 py-0.5 font-body text-[10.5px] text-secondary-text"
                            >
                              <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                              {change}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
