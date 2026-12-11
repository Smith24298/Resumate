import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  Check,
  Download,
  FileJson2,
  LayoutTemplate,
  PenLine,
  Upload,
} from 'lucide-react'
import { cn } from '../../lib/cn'
import { Reveal } from '../Reveal'

type SectionKey = 'summary' | 'experience' | 'skills'
type TemplateKey = 'editorial' | 'minimal' | 'technical'

const SECTIONS: { key: SectionKey; label: string; meta: string }[] = [
  { key: 'summary', label: 'Professional summary', meta: 'Active' },
  { key: 'experience', label: 'Work experience', meta: '2 roles' },
  { key: 'skills', label: 'Technical skills', meta: '6 items' },
]

const TEMPLATES: { key: TemplateKey; label: string; note: string }[] = [
  { key: 'editorial', label: 'Editorial', note: 'Strong rules' },
  { key: 'minimal', label: 'Minimal', note: 'Quiet spacing' },
  { key: 'technical', label: 'Technical', note: 'Dense, scannable' },
]

const CAPABILITIES = [
  {
    icon: PenLine,
    title: 'Write with structure',
    detail:
      'Section-by-section editing with rich text, reordering, and a live document preview that stays honest to the export.',
  },
  {
    icon: FileJson2,
    title: 'Import with care',
    detail:
      'Bring in a Resumate JSON export. The schema is validated and migrated before a new document is created.',
  },
  {
    icon: LayoutTemplate,
    title: 'Change the frame',
    detail:
      'Switch templates without rewriting content. Typography, spacing, and hierarchy update around your words.',
  },
  {
    icon: Download,
    title: 'Export what you see',
    detail:
      'Download a PDF that matches the preview, or take the structured JSON with you. Nothing is locked in.',
  },
] as const

const HEADER_STYLES: Record<TemplateKey, string> = {
  editorial: 'border-b-2 border-deep-evergreen pb-4',
  minimal: 'border-b border-border-hairline pb-4',
  technical: 'border-b-2 border-primary-teal bg-warm-off-white/70 -mx-4 px-4 pt-3 rounded-sm pb-4',
}

export function CreateSection() {
  const [activeSection, setActiveSection] = useState<SectionKey>('summary')
  const [template, setTemplate] = useState<TemplateKey>('editorial')
  const [saving, setSaving] = useState(false)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const markSaving = () => {
    setSaving(true)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setSaving(false), 720)
  }

  return (
    <section
      id="workspace"
      className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end lg:gap-gutter-xl">
          <Reveal className="lg:col-span-7">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-teal">
              01 / The workspace
            </span>
            <h2 className="mt-4 max-w-2xl font-headline text-[34px] leading-[1.06] tracking-[-0.02em] text-deep-evergreen text-balance sm:text-[44px]">
              A workspace built around the document, not the dashboard.
            </h2>
            <p className="mt-5 max-w-xl font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
              Start from a blank page, a sample, or an exported document. Shape it section by
              section, then move it into the world as a PDF or structured JSON.
            </p>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-5">
            <ul className="divide-y divide-border-hairline border-y border-border-hairline">
              {CAPABILITIES.map((item, index) => (
                <li key={item.title} className="group py-4 first:pt-3 last:pb-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 font-mono text-[10px] text-secondary-text">
                      0{index + 1}
                    </span>
                    <item.icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary-teal"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-body text-[13px] font-semibold text-deep-evergreen">
                        {item.title}
                      </h3>
                      <p className="mt-1 font-body text-[12px] leading-relaxed text-secondary-text">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delayMs={120} className="mt-12 md:mt-16">
          <div className="overflow-hidden rounded-2xl border border-border-hairline bg-warm-off-white shadow-paper">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-pure-white px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-deep-evergreen text-[10px] font-semibold text-on-deep-evergreen">
                  R
                </span>
                <span className="font-body text-[12.5px] font-medium text-deep-evergreen">
                  Alex_Morgan_Senior_Backend
                </span>
                <span className="hidden rounded-full bg-soft-mint px-2 py-0.5 font-body text-[10.5px] text-on-soft-mint sm:inline">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={saving ? 'saving' : 'saved'}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-1"
                    >
                      {saving ? (
                        'Saving…'
                      ) : (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Saved
                        </>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>

              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                <span className="rounded-sm border border-border-hairline bg-warm-off-white px-2 py-1">
                  Inter
                </span>
                <span className="rounded-sm border border-border-hairline bg-warm-off-white px-2 py-1">
                  10.5 pt
                </span>
                <span className="rounded-sm bg-deep-evergreen px-2 py-1 text-on-deep-evergreen">
                  PDF
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <aside className="border-b border-border-hairline p-4 sm:p-5 lg:col-span-3 lg:border-b-0 lg:border-r">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                  Document sections
                </span>
                <div className="mt-3 flex flex-col gap-1">
                  {SECTIONS.map((item) => {
                    const isActive = activeSection === item.key
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setActiveSection(item.key)
                          markSaving()
                        }}
                        className={cn(
                          'relative flex items-center justify-between rounded-md px-3 py-2.5 text-left font-body text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                          isActive
                            ? 'text-deep-evergreen'
                            : 'text-secondary-text hover:bg-pure-white hover:text-deep-evergreen',
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="workspace-section-active"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-md border border-primary-teal/60 bg-soft-mint/70"
                          />
                        )}
                        <span className="relative z-10 font-medium">{item.label}</span>
                        <span
                          className={cn(
                            'relative z-10 font-mono text-[10px]',
                            isActive ? 'text-primary-teal' : 'text-secondary-text',
                          )}
                        >
                          {item.meta}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="mt-6">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                    Template
                  </span>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {TEMPLATES.map((item) => {
                      const isActive = template === item.key
                      return (
                        <motion.button
                          key={item.key}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            setTemplate(item.key)
                            markSaving()
                          }}
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.99 }}
                          className={cn(
                            'flex items-center justify-between rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                            isActive
                              ? 'border-primary-teal bg-pure-white'
                              : 'border-border-hairline bg-transparent hover:border-primary-teal/60',
                          )}
                        >
                          <span>
                            <span className="block font-body text-[12px] font-medium text-deep-evergreen">
                              {item.label}
                            </span>
                            <span className="block font-body text-[10.5px] text-secondary-text">
                              {item.note}
                            </span>
                          </span>
                          <span
                            className={cn(
                              'h-2 w-2 rounded-full',
                              isActive ? 'bg-primary-teal' : 'bg-border-hairline',
                            )}
                            aria-hidden="true"
                          />
                        </motion.button>
                      )
                    })}
                  </div>
                </div>
              </aside>

              <div className="bg-warm-off-white/60 p-4 sm:p-6 lg:col-span-9 lg:p-8">
                <motion.article
                  layout
                  className="mx-auto w-full max-w-2xl rounded-lg border border-border-hairline bg-pure-white p-5 shadow-paper sm:p-8"
                >
                  <div className={HEADER_STYLES[template]}>
                    <h3 className="font-headline text-[26px] leading-tight text-deep-evergreen">
                      Alex Morgan
                    </h3>
                    <p className="mt-1 font-body text-[13px] font-medium text-primary-teal">
                      Senior Software Engineer
                    </p>
                    <p className="mt-2 font-body text-[11px] text-secondary-text">
                      San Francisco, CA · alex.morgan@resumate.demo · +1 (415) 555-0148
                    </p>
                  </div>

                  <div className="mt-5 flex flex-col gap-4">
                    <motion.div
                      animate={
                        activeSection === 'summary'
                          ? { opacity: 1 }
                          : { opacity: 0.72 }
                      }
                      className={cn(
                        'rounded-md border p-3 transition-colors',
                        activeSection === 'summary'
                          ? 'border-fresh-mint/60 bg-soft-mint/45'
                          : 'border-transparent',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary-teal">
                          Professional summary
                        </span>
                        {activeSection === 'summary' && (
                          <span className="font-mono text-[9px] uppercase tracking-wider text-primary-teal">
                            Editing
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-body text-[12.5px] leading-relaxed text-main-text">
                        Backend systems engineer with 6+ years building high-throughput APIs,
                        optimizing PostgreSQL storage layers, and leading reliability initiatives
                        across distributed cloud services.
                      </p>
                    </motion.div>

                    <motion.div
                      animate={
                        activeSection === 'experience'
                          ? { opacity: 1 }
                          : { opacity: 0.72 }
                      }
                      className={cn(
                        'rounded-md border p-3 transition-colors',
                        activeSection === 'experience'
                          ? 'border-fresh-mint/60 bg-soft-mint/45'
                          : 'border-transparent',
                      )}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                        Experience
                      </span>
                      <div className="mt-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-body text-[12.5px] font-semibold text-deep-evergreen">
                            CloudScale Systems — Senior Software Engineer
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-secondary-text">
                            2023 — now
                          </span>
                        </div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 font-body text-[11.5px] leading-relaxed text-secondary-text">
                          <li>
                            Designed Python &amp; Go APIs handling 18,000 requests/sec at 99.98%
                            uptime.
                          </li>
                          <li>
                            Optimized PostgreSQL query plans and partitioning, reducing p95 read
                            latency by 42%.
                          </li>
                        </ul>
                      </div>
                    </motion.div>

                    <motion.div
                      animate={activeSection === 'skills' ? { opacity: 1 } : { opacity: 0.72 }}
                      className={cn(
                        'rounded-md border p-3 transition-colors',
                        activeSection === 'skills'
                          ? 'border-fresh-mint/60 bg-soft-mint/45'
                          : 'border-transparent',
                      )}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                        Core competencies
                      </span>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[
                          'Python',
                          'Go',
                          'PostgreSQL',
                          'API design',
                          'Distributed systems',
                          'Kubernetes',
                        ].map((skill) => (
                          <span
                            key={skill}
                            className="rounded-sm border border-border-hairline bg-warm-off-white px-2 py-1 font-body text-[10.5px] text-main-text"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  </div>
                </motion.article>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={160} className="mt-8">
          <ol className="flex flex-col items-stretch gap-2 rounded-xl border border-border-hairline bg-warm-off-white/70 p-3 font-body text-[11.5px] text-secondary-text sm:flex-row sm:items-center">
            {[
              { icon: Upload, label: 'Import JSON' },
              { icon: Check, label: 'Validate & migrate' },
              { icon: PenLine, label: 'Edit with preview' },
              { icon: Download, label: 'Export PDF or JSON' },
            ].map((step, index) => (
              <li key={step.label} className="flex flex-1 items-center gap-2">
                <step.icon className="h-3.5 w-3.5 shrink-0 text-primary-teal" aria-hidden="true" />
                <span className="flex-1">{step.label}</span>
                {index < 3 && (
                  <ArrowRight
                    className="hidden h-3.5 w-3.5 shrink-0 text-border-hairline sm:block"
                    aria-hidden="true"
                  />
                )}
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  )
}
