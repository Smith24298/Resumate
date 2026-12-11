import type { ReactNode } from 'react'
import { motion, type Variants } from 'motion/react'
import { cn } from '../../lib/cn'

export type HeroDocKey = 'resume' | 'cover' | 'portfolio'
export type DocPosition = 'center' | 'left' | 'right'

type MotionOffsets = {
  left: { x: number; y: number; rotate: number; scale: number }
  right: { x: number; y: number; rotate: number; scale: number }
}

type DocumentFrameProps = {
  docKey: HeroDocKey
  label: string
  position: DocPosition
  compact: boolean
  onSelect: () => void
  className?: string
  maxWidthClass: string
  children: ReactNode
}

function getOffsets(compact: boolean): MotionOffsets {
  return compact
    ? {
        left: { x: -14, y: 22, rotate: -1.4, scale: 0.96 },
        right: { x: 16, y: 34, rotate: 1.8, scale: 0.93 },
      }
    : {
        left: { x: -52, y: 30, rotate: -2.4, scale: 0.94 },
        right: { x: 58, y: 44, rotate: 2.8, scale: 0.91 },
      }
}

function getVariants(compact: boolean): Variants {
  const offsets = getOffsets(compact)
  return {
    center: { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, zIndex: 30 },
    left: { ...offsets.left, opacity: 0.96, zIndex: 20 },
    right: { ...offsets.right, opacity: 0.92, zIndex: 10 },
  }
}

function DocumentFrame({
  docKey,
  label,
  position,
  compact,
  onSelect,
  className,
  maxWidthClass,
  children,
}: DocumentFrameProps) {
  const isActive = position === 'center'

  return (
    <motion.article
      id={`hero-doc-${docKey}`}
      data-doc-key={docKey}
      variants={getVariants(compact)}
      initial={false}
      animate={position}
      transition={{ type: 'spring', stiffness: 230, damping: 28, mass: 0.9 }}
      whileHover={isActive ? { y: -5 } : undefined}
      role="button"
      tabIndex={isActive ? 0 : -1}
      aria-label={`Inspect ${label} document`}
      aria-hidden={!isActive}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        'col-start-1 row-start-1 mx-auto w-full cursor-pointer overflow-hidden rounded-[18px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 focus-visible:ring-offset-warm-off-white',
        maxWidthClass,
        isActive
          ? 'border-border-hairline bg-pure-white shadow-paper-active'
          : 'border-border-hairline/80 shadow-paper',
        className,
      )}
    >
      {children}
    </motion.article>
  )
}

function DocumentChrome({ index, label, note }: { index: string; label: string; note: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border-hairline px-5 py-3 sm:px-6">
      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary-teal">
        {index} / {label}
      </span>
      <span className="inline-flex items-center gap-1.5 font-body text-[11px] text-secondary-text">
        <span className="h-1.5 w-1.5 rounded-full bg-primary-teal" aria-hidden="true" />
        {note}
      </span>
    </div>
  )
}

type HeroDocumentProps = Omit<
  DocumentFrameProps,
  'docKey' | 'label' | 'maxWidthClass' | 'children' | 'className'
>

export function ResumeDocument(props: HeroDocumentProps) {
  return (
    <DocumentFrame
      {...props}
      docKey="resume"
      label="resume"
      maxWidthClass="max-w-[510px]"
    >
      <DocumentChrome index="01" label="Resume" note="Primary document" />

      <div className="p-5 sm:p-7">
        <div className="flex flex-col gap-2 border-b border-deep-evergreen/20 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-headline text-[22px] leading-tight text-deep-evergreen">
              Alex Morgan
            </h2>
            <p className="mt-0.5 font-body text-body-sm font-medium text-primary-teal">
              Senior Software Engineer
            </p>
          </div>
          <div className="font-body text-[11px] leading-relaxed text-secondary-text sm:text-right">
            <div>San Francisco, CA</div>
            <div>alex.morgan@resumate.demo</div>
            <div>github.com/alexmorgan</div>
          </div>
        </div>

        <div className="mt-4">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
            Professional summary
          </h3>
          <p className="mt-1.5 font-body text-[13px] leading-relaxed text-main-text">
            Backend and distributed systems engineer with 6+ years designing high-throughput APIs,
            PostgreSQL data layers, and fault-tolerant cloud infrastructure.
          </p>
        </div>

        <div className="mt-4">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
            Experience
          </h3>
          <div className="mt-2 flex flex-col gap-3">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-body text-[12.5px] font-semibold text-deep-evergreen">
                  Senior Software Engineer · CloudScale
                </span>
                <span className="shrink-0 font-mono text-[10px] text-secondary-text">
                  2023 — now
                </span>
              </div>
              <ul className="mt-1 list-disc space-y-1 pl-4 font-body text-[12px] leading-relaxed text-secondary-text">
                <li>
                  Architected Python &amp; Go APIs serving 18,000 req/s at 99.98% availability.
                </li>
                <li>
                  Optimized PostgreSQL indexing and partitioning, cutting p95 latency by 42%.
                </li>
              </ul>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-body text-[12.5px] font-semibold text-deep-evergreen">
                  Backend Engineer · Veridian Data
                </span>
                <span className="shrink-0 font-mono text-[10px] text-secondary-text">
                  2020 — 23
                </span>
              </div>
              <ul className="mt-1 list-disc space-y-1 pl-4 font-body text-[12px] leading-relaxed text-secondary-text">
                <li>Built event ingestion workers processing 40M+ daily webhook events.</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border-hairline pt-3 sm:grid-cols-2">
          <div>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
              Technical skills
            </h3>
            <p className="mt-1 font-body text-[11.5px] leading-snug text-main-text">
              Python · Go · PostgreSQL · API design · Distributed systems · Kubernetes
            </p>
          </div>
          <div>
            <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
              Education
            </h3>
            <p className="mt-1 font-body text-[11.5px] leading-snug text-main-text">
              B.S. Computer Science, UC Berkeley
            </p>
            <p className="mt-0.5 font-body text-[10.5px] leading-snug text-secondary-text">
              Creator of QueryPulse
            </p>
          </div>
        </div>
      </div>
    </DocumentFrame>
  )
}

export function CoverDocument(props: HeroDocumentProps) {
  return (
    <DocumentFrame
      {...props}
      docKey="cover"
      label="cover letter"
      maxWidthClass="max-w-[455px]"
      className="bg-[#fbfcf9]"
    >
      <DocumentChrome index="02" label="Cover letter" note="Tailored to role" />

      <div className="p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-2 border-b border-border-hairline pb-3">
          <span className="font-headline text-title-md text-deep-evergreen">Alex Morgan</span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-secondary-text">
            Oct 2026
          </span>
        </div>

        <p className="mt-4 font-body text-[11px] uppercase tracking-[0.14em] text-secondary-text">
          Northstar Infrastructure · Staff Backend Engineer
        </p>

        <p className="mt-3 font-body text-[12.5px] font-medium text-deep-evergreen">
          Dear Hiring Team,
        </p>

        <div className="mt-2.5 flex flex-col gap-2.5 font-body text-[12.5px] leading-relaxed text-secondary-text">
          <p>
            Over the past six years building backend platforms at CloudScale Systems, I have focused
            on the exact challenges Northstar is solving: predictable API latency, resilient
            PostgreSQL storage, and clear operational observability.
          </p>
          <p>
            Recently, I led the redesign of our core ingestion API and query routing layer, cutting
            tail latency by 42% while supporting 3× tenant growth without additional database
            shards.
          </p>
          <p>
            I would welcome the chance to bring that same care to Northstar&apos;s developer
            platform.
          </p>
        </div>

        <div className="mt-5 border-t border-border-hairline pt-3">
          <span className="font-body text-[12.5px] font-medium text-deep-evergreen">
            Sincerely, Alex Morgan
          </span>
        </div>
      </div>
    </DocumentFrame>
  )
}

export function PortfolioDocument(props: HeroDocumentProps) {
  return (
    <DocumentFrame
      {...props}
      docKey="portfolio"
      label="portfolio"
      maxWidthClass="max-w-[440px]"
      className="bg-light-surface-container-low"
    >
      <DocumentChrome index="03" label="Portfolio" note="Selected work" />

      <div className="p-5 sm:p-7">
        <h2 className="font-headline text-title-md text-deep-evergreen">
          Alex Morgan — Systems work
        </h2>
        <p className="mt-1 font-body text-[11.5px] text-secondary-text">
          Case studies in distributed reliability &amp; query performance
        </p>

        <div className="mt-4 flex flex-col gap-2.5">
          {[
            {
              title: 'QueryPulse Engine',
              meta: 'PostgreSQL · Go',
              body: 'Adaptive index advisor and query plan analyzer for multi-tenant analytics clusters.',
            },
            {
              title: 'EdgeGate Limiter',
              meta: 'Distributed · Redis',
              body: 'Token-bucket rate limiting across 14 regional edge POPs with sub-2ms overhead.',
            },
          ].map((project) => (
            <div
              key={project.title}
              className="rounded-md border border-border-hairline bg-pure-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-[12.5px] font-semibold text-deep-evergreen">
                  {project.title}
                </span>
                <span className="font-mono text-[10px] text-primary-teal">{project.meta}</span>
              </div>
              <p className="mt-1 font-body text-[11.5px] leading-relaxed text-secondary-text">
                {project.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border-hairline pt-3 font-body text-[10.5px] text-secondary-text">
          <span>Architecture brief</span>
          <span className="font-mono uppercase tracking-wider">Updated Oct 2026</span>
        </div>
      </div>
    </DocumentFrame>
  )
}
