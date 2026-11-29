import { useState } from 'react'
import { Reveal } from '../Reveal'
import { cn } from '../../lib/cn'

type SkillKey = 'python' | 'postgres' | 'distributed' | 'iac'

const REQUIREMENTS: { skill: SkillKey; emphasized: string; before: string; after: string }[] = [
  {
    skill: 'python',
    emphasized: 'Python',
    before: 'Production experience building services in ',
    after: ' and modern typed languages.',
  },
  {
    skill: 'postgres',
    emphasized: 'PostgreSQL',
    before: 'Deep fluency in ',
    after: ' schema design and query optimization.',
  },
  {
    skill: 'python',
    emphasized: 'API design',
    before: 'Track record in ',
    after: ' for high-volume external developers.',
  },
  {
    skill: 'distributed',
    emphasized: 'Distributed systems',
    before: 'Hands-on architecture of ',
    after: ' and fault tolerance.',
  },
  {
    skill: 'iac',
    emphasized: 'Multi-region Terraform IaC',
    before: 'Experience managing ',
    after: ' deployments.',
  },
]

const EVIDENCE: { skill: SkillKey; title: string; tag: string; before: string; highlight: string; after: string }[] = [
  {
    skill: 'python',
    title: 'CloudScale Systems',
    tag: 'Python · API design',
    before: 'Architected ',
    highlight: 'Python',
    after: ' & Go services with clean REST & gRPC API design serving 18,000 req/s.',
  },
  {
    skill: 'postgres',
    title: 'Database Performance',
    tag: 'PostgreSQL',
    before: 'Optimized ',
    highlight: 'PostgreSQL',
    after: ' indexing and table partitioning, cutting p95 read latency by 42%.',
  },
  {
    skill: 'distributed',
    title: 'Veridian Data',
    tag: 'Distributed systems',
    before: 'Built ',
    highlight: 'distributed event ingestion',
    after: ' pipelines with idempotent retry queues.',
  },
]

export function UnderstandSection() {
  const [activeSkill, setActiveSkill] = useState<SkillKey | null>(null)

  return (
    <section
      id="understand"
      className="scroll-mt-20 border-t border-border-hairline bg-warm-off-white py-section"
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
        <div className="max-w-2xl mb-gutter-xl flex flex-col gap-gutter-sm">
          <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
            02 / UNDERSTAND
          </span>
          <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-evergreen text-balance">
            One role. Two perspectives. A clearer picture.
          </h2>
          <p className="font-body text-body-lg text-secondary-text text-pretty">
            Understand what an opportunity requires and see how your experience aligns with it.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          <Reveal className="lg:col-span-5">
            <article className="h-full bg-pure-white border border-border-hairline rounded p-gutter-lg shadow-paper flex flex-col gap-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-border-hairline pb-3">
                <div>
                  <span className="font-mono text-label-sm uppercase text-secondary-text block">
                    Target Role
                  </span>
                  <h3 className="font-headline text-title-md text-deep-evergreen">
                    Staff Backend Engineer
                  </h3>
                </div>
                <span className="font-body text-label-sm text-secondary-text">
                  Northstar Infrastructure
                </span>
              </div>

              <div className="flex flex-col gap-3 font-body text-body-sm text-main-text leading-relaxed">
                <p className="text-secondary-text">
                  We are looking for an experienced backend engineer to help scale our core
                  developer platform.
                </p>
                <div>
                  <span className="font-mono text-label-sm uppercase text-secondary-text block mb-2">
                    Key Requirements{' '}
                    <span className="normal-case font-body text-secondary-text">
                      (hover to trace)
                    </span>
                  </span>
                  <ul className="space-y-2.5">
                    {REQUIREMENTS.map((item, index) => (
                      <li
                        key={`${item.skill}-${index}`}
                        data-skill-trigger={item.skill}
                        tabIndex={0}
                        onMouseEnter={() => setActiveSkill(item.skill)}
                        onMouseLeave={() => setActiveSkill(null)}
                        onFocus={() => setActiveSkill(item.skill)}
                        onBlur={() => setActiveSkill(null)}
                        onClick={() => setActiveSkill(item.skill)}
                        className={cn(
                          'skill-trigger flex items-start gap-2 p-1 -mx-1 rounded-sm cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                          item.skill === 'iac'
                            ? 'hover:bg-amber-container/50'
                            : 'hover:bg-soft-mint/30',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-1.5 w-2 h-2 rounded-full shrink-0',
                            item.skill === 'iac' ? 'bg-amber-accent' : 'bg-primary-teal',
                          )}
                        />
                        <span>
                          {item.before}
                          <mark
                            className={cn(
                              'px-1.5 py-0.5 rounded-sm font-medium',
                              item.skill === 'iac'
                                ? 'bg-amber-container text-on-amber-container'
                                : 'bg-soft-mint text-deep-evergreen',
                            )}
                          >
                            {item.emphasized}
                          </mark>
                          {item.after}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal delayMs={90} className="lg:col-span-5">
            <article className="h-full bg-pure-white border border-border-hairline rounded p-gutter-lg shadow-paper flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-border-hairline pb-3">
                <div>
                  <span className="font-mono text-label-sm uppercase text-primary-teal block">
                    Your Resume
                  </span>
                  <h3 className="font-headline text-title-md text-deep-evergreen">Alex Morgan</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-soft-mint text-on-soft-mint font-body text-label-sm">
                  Matched Evidence
                </span>
              </div>

              <div className="flex flex-col gap-3 font-body text-body-sm text-main-text leading-relaxed">
                {EVIDENCE.map((item) => (
                  <div
                    key={item.skill}
                    data-skill-target={item.skill}
                    className={cn(
                      'skill-target p-3 rounded-sm border transition-all duration-150',
                      activeSkill === item.skill
                        ? 'ring-2 ring-primary-teal bg-soft-mint/70 border-fresh-mint/40'
                        : 'bg-soft-mint/40 border-fresh-mint/40',
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-deep-evergreen">{item.title}</span>
                      <span className="font-mono text-label-sm text-primary-teal">{item.tag}</span>
                    </div>
                    <p className="text-main-text">
                      {item.before}
                      <mark className="px-1 py-0.5 rounded-sm bg-soft-mint text-deep-evergreen font-medium">
                        {item.highlight}
                      </mark>
                      {item.after}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          </Reveal>

          <Reveal delayMs={180} className="lg:col-span-2">
            <aside className="h-full bg-light-surface-container-low border border-border-hairline rounded p-gutter-md flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-md">
                <span className="font-mono text-label-sm uppercase text-secondary-text">
                  Alignment Notes
                </span>

                <div className="flex flex-col gap-2">
                  <div className="p-2.5 rounded-sm bg-pure-white border border-border-hairline">
                    <span className="font-mono text-label-sm text-primary-teal block mb-0.5">
                      STRONG EVIDENCE
                    </span>
                    <span className="font-body text-body-sm font-semibold text-deep-evergreen">
                      4 core requirements
                    </span>
                    <p className="font-body text-label-sm text-secondary-text mt-1">
                      Python, PostgreSQL, API design, and Distributed systems are directly backed by
                      project outcomes.
                    </p>
                  </div>

                  <div className="p-2.5 rounded-sm bg-amber-container border border-amber-accent/30">
                    <span className="font-mono text-label-sm text-on-amber-container block mb-0.5">
                      NEEDS ATTENTION
                    </span>
                    <span className="font-body text-body-sm font-semibold text-on-amber-container">
                      Multi-region IaC
                    </span>
                    <p className="font-body text-label-sm text-on-amber-container mt-1">
                      Not mentioned on your resume. Add Terraform context if you have it.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border-hairline">
                <span className="font-body text-label-sm text-secondary-text">
                  Side-by-side comparison highlights gaps before you apply.
                </span>
              </div>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
