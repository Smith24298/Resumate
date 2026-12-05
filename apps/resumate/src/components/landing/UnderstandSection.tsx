import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Minus, Sparkles } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Reveal } from '../Reveal'

type SkillKey = 'python' | 'postgres' | 'api' | 'distributed' | 'iac'

type Requirement = {
  key: SkillKey
  before: string
  emphasis: string
  after: string
  missing?: boolean
}

type Evidence = {
  key: SkillKey
  company: string
  tag: string
  before: string
  highlight: string
  after: string
}

const REQUIREMENTS: Requirement[] = [
  {
    key: 'python',
    before: 'Production experience building services in ',
    emphasis: 'Python',
    after: ' and modern typed languages.',
  },
  {
    key: 'postgres',
    before: 'Deep fluency in ',
    emphasis: 'PostgreSQL',
    after: ' schema design and query optimization.',
  },
  {
    key: 'api',
    before: 'Track record in ',
    emphasis: 'API design',
    after: ' for high-volume external developers.',
  },
  {
    key: 'distributed',
    before: 'Hands-on architecture of ',
    emphasis: 'distributed systems',
    after: ' and fault tolerance.',
  },
  {
    key: 'iac',
    before: 'Experience managing ',
    emphasis: 'multi-region Terraform IaC',
    after: ' deployments.',
    missing: true,
  },
]

const EVIDENCE: Evidence[] = [
  {
    key: 'python',
    company: 'CloudScale Systems',
    tag: 'Python · API design',
    before: 'Architected ',
    highlight: 'Python',
    after: ' & Go services with clean REST & gRPC APIs serving 18,000 req/s.',
  },
  {
    key: 'postgres',
    company: 'Database performance',
    tag: 'PostgreSQL',
    before: 'Optimized ',
    highlight: 'PostgreSQL',
    after: ' indexing and table partitioning, cutting p95 read latency by 42%.',
  },
  {
    key: 'distributed',
    company: 'Veridian Data',
    tag: 'Distributed systems',
    before: 'Built ',
    highlight: 'distributed event ingestion',
    after: ' pipelines with idempotent retry queues.',
  },
  {
    key: 'api',
    company: 'CloudScale Systems',
    tag: 'API design',
    before: 'Designed ',
    highlight: 'external developer APIs',
    after: ' with versioned contracts and clear error semantics.',
  },
]

const NOTES: Record<SkillKey, { label: string; detail: string; tone: 'strong' | 'gap' }> = {
  python: {
    label: 'Strong evidence',
    detail: 'Production Python and Go services are named directly, with scale and availability.',
    tone: 'strong',
  },
  postgres: {
    label: 'Strong evidence',
    detail: 'The resume names the mechanism (indexing, partitioning) and a measurable outcome.',
    tone: 'strong',
  },
  api: {
    label: 'Strong evidence',
    detail: 'API design is backed by a concrete role and a stated throughput figure.',
    tone: 'strong',
  },
  distributed: {
    label: 'Strong evidence',
    detail: 'Distributed ingestion work is specific and connected to reliability outcomes.',
    tone: 'strong',
  },
  iac: {
    label: 'Needs attention',
    detail:
      'Terraform is not mentioned. If you have that experience, add the environment, scope, and result. If not, leave it out.',
    tone: 'gap',
  },
}

const EVIDENCED = REQUIREMENTS.filter((item) => !item.missing).length

export function UnderstandSection() {
  const [activeSkill, setActiveSkill] = useState<SkillKey | null>(null)
  const note = activeSkill ? NOTES[activeSkill] : null

  return (
    <section
      id="assist"
      className="scroll-mt-20 border-t border-border-hairline bg-warm-off-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <Reveal>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-teal">
                  02 / Job-aware assistance
                </span>
                <span className="rounded-full border border-border-hairline bg-pure-white px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-secondary-text">
                  Product preview
                </span>
              </div>
              <h2 className="mt-4 font-headline text-[34px] leading-[1.06] tracking-[-0.02em] text-deep-evergreen text-balance sm:text-[44px]">
                Read the role. Then read yourself the way a hiring manager will.
              </h2>
              <p className="mt-5 max-w-xl font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
                The next layer of the workspace starts from the job description: map each
                requirement to evidence already in your document, then show the gaps without
                filling them in for you.
              </p>
              <p className="mt-3 font-body text-[11.5px] leading-relaxed text-secondary-text">
                Job analysis is in development and is not part of the current release.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-4 rounded-xl border border-border-hairline bg-pure-white px-4 py-3 shadow-paper">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-mint text-primary-teal">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="font-body text-[12px] font-semibold text-deep-evergreen">
                  {EVIDENCED} of {REQUIREMENTS.length} requirements evidenced
                </div>
                <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-border-hairline">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(EVIDENCED / REQUIREMENTS.length) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-primary-teal"
                  />
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-gutter-lg">
          <Reveal className="lg:col-span-5">
            <article className="flex h-full flex-col gap-4 rounded-xl border border-border-hairline bg-pure-white p-5 shadow-paper sm:p-6">
              <div className="flex flex-col gap-1 border-b border-border-hairline pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                    Target role
                  </span>
                  <h3 className="mt-0.5 font-headline text-title-md text-deep-evergreen">
                    Staff Backend Engineer
                  </h3>
                </div>
                <span className="font-body text-[11px] text-secondary-text">
                  Northstar Infrastructure
                </span>
              </div>

              <p className="font-body text-[12.5px] leading-relaxed text-secondary-text">
                We are looking for an experienced backend engineer to help scale our core developer
                platform.
              </p>

              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                  Key requirements
                </span>
                <ul className="mt-2 flex flex-col gap-1">
                  {REQUIREMENTS.map((item) => {
                    const isActive = activeSkill === item.key
                    const isMissing = item.missing
                    return (
                      <li key={item.key} className="relative">
                        <button
                          type="button"
                          aria-pressed={isActive}
                          onMouseEnter={() => setActiveSkill(item.key)}
                          onMouseLeave={() => setActiveSkill(null)}
                          onFocus={() => setActiveSkill(item.key)}
                          onBlur={() => setActiveSkill(null)}
                          onClick={() => setActiveSkill(item.key)}
                          className={cn(
                            'relative flex w-full items-start gap-2 rounded-md px-2 py-2 text-left font-body text-[12px] leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                            isActive ? 'text-deep-evergreen' : 'text-main-text',
                          )}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="assist-requirement-active"
                              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                              className={cn(
                                'absolute inset-0 rounded-md border',
                                isMissing
                                  ? 'border-amber-accent/30 bg-amber-container/70'
                                  : 'border-fresh-mint/50 bg-soft-mint/70',
                              )}
                            />
                          )}
                          <span
                            className={cn(
                              'relative z-10 mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                              isMissing ? 'bg-amber-accent' : 'bg-primary-teal',
                            )}
                            aria-hidden="true"
                          />
                          <span className="relative z-10">
                            {item.before}
                            <mark
                              className={cn(
                                'rounded-sm px-1 py-0.5 font-medium',
                                isMissing
                                  ? 'bg-amber-container text-on-amber-container'
                                  : 'bg-soft-mint text-deep-evergreen',
                              )}
                            >
                              {item.emphasis}
                            </mark>
                            {item.after}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <p className="mt-auto border-t border-border-hairline pt-3 font-body text-[11px] text-secondary-text">
                Hover, focus, or tap a requirement to trace it through your resume.
              </p>
            </article>
          </Reveal>

          <Reveal delayMs={90} className="lg:col-span-5">
            <article className="flex h-full flex-col gap-4 rounded-xl border border-border-hairline bg-pure-white p-5 shadow-paper sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary-teal">
                    Your resume
                  </span>
                  <h3 className="mt-0.5 font-headline text-title-md text-deep-evergreen">
                    Alex Morgan
                  </h3>
                </div>
                <span className="rounded-full bg-soft-mint px-2.5 py-0.5 font-body text-[10.5px] text-on-soft-mint">
                  Evidence mapped
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {EVIDENCE.map((item) => {
                  const isActive = activeSkill === item.key
                  return (
                    <motion.div
                      key={`${item.key}-${item.company}`}
                      animate={{
                        borderColor: isActive ? 'rgba(23,111,98,0.7)' : 'rgba(220,226,219,1)',
                        backgroundColor: isActive ? 'rgba(232,243,237,0.9)' : 'rgba(232,243,237,0.4)',
                      }}
                      transition={{ duration: 0.22 }}
                      className={cn(
                        'rounded-lg border p-3',
                        isActive && 'shadow-[0_0_0_2px_rgba(23,111,98,0.18)]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-body text-[12px] font-semibold text-deep-evergreen">
                          {item.company}
                        </span>
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-primary-teal">
                          {item.tag}
                        </span>
                      </div>
                      <p className="mt-1 font-body text-[11.5px] leading-relaxed text-main-text">
                        {item.before}
                        <mark className="rounded-sm bg-soft-mint px-1 py-0.5 font-medium text-deep-evergreen">
                          {item.highlight}
                        </mark>
                        {item.after}
                      </p>
                    </motion.div>
                  )
                })}
              </div>

              <p className="mt-auto border-t border-border-hairline pt-3 font-body text-[11px] text-secondary-text">
                Only claims already present in your document are matched. No experience is invented.
              </p>
            </article>
          </Reveal>

          <Reveal delayMs={180} className="lg:col-span-2">
            <aside className="flex h-full flex-col gap-3 rounded-xl border border-border-hairline bg-light-surface-container-low p-4 sm:p-5">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                Alignment notes
              </span>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={note ? activeSkill : 'overview'}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-2"
                >
                  {note ? (
                    <div
                      className={cn(
                        'rounded-md border p-3',
                        note.tone === 'gap'
                          ? 'border-amber-accent/30 bg-amber-container'
                          : 'border-fresh-mint/40 bg-pure-white',
                      )}
                    >
                      <span
                        className={cn(
                          'flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider',
                          note.tone === 'gap' ? 'text-on-amber-container' : 'text-primary-teal',
                        )}
                      >
                        {note.tone === 'gap' ? (
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        )}
                        {note.label}
                      </span>
                      <p
                        className={cn(
                          'mt-1 font-body text-[11.5px] leading-relaxed',
                          note.tone === 'gap' ? 'text-on-amber-container' : 'text-main-text',
                        )}
                      >
                        {note.detail}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-md border border-border-hairline bg-pure-white p-3">
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-primary-teal">
                          Evidenced
                        </span>
                        <p className="mt-1 font-body text-[11.5px] leading-relaxed text-main-text">
                          Four requirements map to named roles, mechanisms, and measurable outcomes.
                        </p>
                      </div>
                      <div className="rounded-md border border-amber-accent/30 bg-amber-container p-3">
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-on-amber-container">
                          Needs attention
                        </span>
                        <p className="mt-1 font-body text-[11.5px] leading-relaxed text-on-amber-container">
                          Multi-region Terraform IaC is not mentioned.
                        </p>
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>

              <p className="mt-auto border-t border-border-hairline pt-3 font-body text-[10.5px] leading-relaxed text-secondary-text">
                Suggestions stay evidence-based. You decide what belongs.
              </p>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
