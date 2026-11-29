import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type HeroDocKey = 'resume' | 'cover' | 'portfolio'

type HeroDocumentProps = {
  docKey: HeroDocKey
  label: string
  style: CSSProperties
  active: boolean
  onSelect: () => void
  className?: string
  maxWidthClass: string
  children: ReactNode
}

function HeroDocument({
  docKey,
  label,
  style,
  active,
  onSelect,
  className,
  maxWidthClass,
  children,
}: HeroDocumentProps) {
  return (
    <article
      id={`doc-${docKey}`}
      data-doc-key={docKey}
      tabIndex={0}
      role="button"
      aria-label={`Inspect ${label} document`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      style={style}
      className={cn(
        'hero-doc w-full transition-all duration-[400ms] ease-document-focus cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
        docKey === 'resume' ? 'relative' : 'absolute',
        maxWidthClass,
        active ? 'shadow-paper-active' : 'shadow-paper',
        className,
      )}
    >
      {children}
    </article>
  )
}

export function ResumeDocument(props: Omit<HeroDocumentProps, 'docKey' | 'label' | 'maxWidthClass' | 'children'>) {
  return (
    <HeroDocument
      {...props}
      docKey="resume"
      label="resume"
      maxWidthClass="max-w-[480px]"
      className="bg-pure-white border border-border-hairline rounded p-gutter-lg sm:p-gutter-xl"
    >
      <div className="flex items-center justify-between border-b border-border-hairline pb-2.5 mb-4">
        <span className="font-mono text-label-sm uppercase text-primary-teal">
          01 / RESUME
        </span>
        <span className="inline-flex items-center gap-1.5 font-body text-label-sm text-secondary-text">
          <span className="w-1.5 h-1.5 rounded-full bg-primary-teal" />
          Primary Document
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-deep-evergreen">
        <div>
          <h2 className="font-headline text-headline-sm text-deep-evergreen">
            Alex Morgan
          </h2>
          <p className="font-body text-body-sm font-medium text-primary-teal">
            Senior Software Engineer
          </p>
        </div>
        <div className="text-left sm:text-right font-body text-label-sm text-secondary-text leading-tight">
          <div>San Francisco, CA</div>
          <div>alex.morgan@resumate.demo · github.com/alexmorgan</div>
        </div>
      </div>

      <div className="mt-3.5">
        <h3 className="font-mono text-label-sm uppercase text-secondary-text mb-1">
          Professional Summary
        </h3>
        <p className="font-body text-body-sm text-main-text leading-snug">
          Backend and distributed systems engineer with 6+ years designing high-throughput APIs,
          PostgreSQL data layers, and fault-tolerant cloud infrastructure.
        </p>
      </div>

      <div className="mt-3.5">
        <h3 className="font-mono text-label-sm uppercase text-secondary-text mb-1.5">
          Experience
        </h3>
        <div className="flex flex-col gap-2.5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-body text-body-sm font-semibold text-deep-evergreen">
                Senior Software Engineer · CloudScale Systems
              </span>
              <span className="font-mono text-label-sm text-secondary-text shrink-0">
                2023 – Present
              </span>
            </div>
            <ul className="mt-1 space-y-1 font-body text-body-sm text-secondary-text list-disc pl-4">
              <li>
                Architected Python &amp; Go REST/gRPC APIs serving 18,000 req/s at 99.98%
                availability.
              </li>
              <li>
                Optimized PostgreSQL indexing and partitioning, reducing p95 query latency by 42%.
              </li>
            </ul>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-body text-body-sm font-semibold text-deep-evergreen">
                Backend Engineer · Veridian Data
              </span>
              <span className="font-mono text-label-sm text-secondary-text shrink-0">
                2020 – 2023
              </span>
            </div>
            <ul className="mt-1 space-y-1 font-body text-body-sm text-secondary-text list-disc pl-4">
              <li>Built distributed event ingestion workers processing 40M+ daily webhook events.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-3.5 pt-3 border-t border-border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <h3 className="font-mono text-label-sm uppercase text-secondary-text mb-1">
            Technical Skills
          </h3>
          <p className="font-body text-label-md text-main-text leading-snug">
            Python, Go, PostgreSQL, API Design, Distributed Systems, Kubernetes
          </p>
        </div>
        <div>
          <h3 className="font-mono text-label-sm uppercase text-secondary-text mb-1">
            Education &amp; Projects
          </h3>
          <p className="font-body text-label-md text-main-text leading-snug">
            B.S. Computer Science, UC Berkeley
          </p>
          <p className="font-body text-label-sm text-secondary-text">
            Creator of QueryPulse (open-source PG analyzer)
          </p>
        </div>
      </div>
    </HeroDocument>
  )
}

export function CoverDocument(props: Omit<HeroDocumentProps, 'docKey' | 'label' | 'maxWidthClass' | 'children'>) {
  return (
    <HeroDocument
      {...props}
      docKey="cover"
      label="cover letter"
      maxWidthClass="max-w-[355px] sm:max-w-[430px]"
      className="bg-warm-off-white border border-border-hairline rounded p-gutter-lg"
    >
      <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-4">
        <span className="font-mono text-label-sm uppercase text-primary-teal">
          02 / COVER LETTER
        </span>
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Northstar Infrastructure
        </span>
      </div>
      <div className="flex flex-col gap-3 text-main-text">
        <div className="flex justify-between items-baseline border-b border-border-hairline pb-2">
          <span className="font-headline text-label-lg text-deep-evergreen">Alex Morgan</span>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            October 2026
          </span>
        </div>
        <p className="font-body text-body-sm font-medium text-deep-evergreen">
          Dear Hiring Team at Northstar,
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
          Over the past six years building backend platforms at CloudScale Systems, I have focused
          on the exact challenges Northstar is solving: predictable API latency, resilient
          PostgreSQL storage, and clear operational observability.
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
          Recently, I led the redesign of our core ingestion API and query routing layer, cutting
          tail latency by 42% while supporting 3x tenant growth without additional database shards.
        </p>
        <div className="pt-2 border-t border-border-hairline">
          <span className="font-body text-body-sm text-deep-evergreen font-medium">
            Sincerely, Alex Morgan
          </span>
        </div>
      </div>
    </HeroDocument>
  )
}

export function PortfolioDocument(
  props: Omit<HeroDocumentProps, 'docKey' | 'label' | 'maxWidthClass' | 'children'>,
) {
  return (
    <HeroDocument
      {...props}
      docKey="portfolio"
      label="portfolio"
      maxWidthClass="max-w-[350px] sm:max-w-[420px]"
      className="bg-light-surface-container-low border border-border-hairline rounded p-gutter-lg"
    >
      <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-3">
        <span className="font-mono text-label-sm uppercase text-primary-teal">
          03 / PORTFOLIO
        </span>
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Selected Architecture
        </span>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="font-headline text-title-md text-deep-evergreen">
            Alex Morgan — Systems Work
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Case studies in distributed reliability &amp; query performance
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          <div className="bg-pure-white border border-border-hairline rounded-sm p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="font-body text-label-md text-deep-evergreen">
                01. QueryPulse Engine
              </span>
              <span className="font-mono text-label-sm text-primary-teal">
                PostgreSQL · Go
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Adaptive index advisor and query plan analyzer for multi-tenant analytics clusters.
            </p>
          </div>
          <div className="bg-pure-white border border-border-hairline rounded-sm p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="font-body text-label-md text-deep-evergreen">
                02. EdgeGate Limiter
              </span>
              <span className="font-mono text-label-sm text-primary-teal">
                Distributed · Redis
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Token-bucket rate limiting across 14 regional edge POPs with sub-2ms overhead.
            </p>
          </div>
        </div>
      </div>
    </HeroDocument>
  )
}
