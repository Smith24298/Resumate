import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../Icon'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { cn } from '../../lib/cn'
import {
  CoverDocument,
  PortfolioDocument,
  ResumeDocument,
  type HeroDocKey,
} from './HeroDocuments'

const DOC_ORDER: HeroDocKey[] = ['resume', 'cover', 'portfolio']

const DOC_TABS: { key: HeroDocKey; label: string }[] = [
  { key: 'resume', label: '01 / RESUME' },
  { key: 'cover', label: '02 / COVER LETTER' },
  { key: 'portfolio', label: '03 / PORTFOLIO' },
]

const TAB_BASE_CLASS =
  'hero-tab-btn px-3 py-1.5 rounded-sm font-mono text-mono-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

const TAB_ACTIVE_CLASS =
  'hero-tab-btn px-3 py-1.5 rounded-sm bg-deep-evergreen text-on-deep-evergreen font-mono text-mono-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

const TAB_INACTIVE_CLASS =
  'hero-tab-btn px-3 py-1.5 rounded-sm bg-pure-white border border-border-hairline text-secondary-text hover:text-deep-evergreen hover:border-primary-teal font-mono text-mono-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

const NAV_BUTTON_CLASS =
  'w-7 h-7 rounded-sm bg-pure-white border border-border-hairline text-deep-evergreen hover:border-primary-teal hover:text-primary-teal inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'

type Offsets = {
  prev: { x: number; y: number; rot: number; scale: number }
  next: { x: number; y: number; rot: number; scale: number }
}

function getOffsets(compact: boolean): Offsets {
  return compact
    ? {
        prev: { x: -10, y: 14, rot: -1, scale: 0.96 },
        next: { x: 10, y: 24, rot: 1.2, scale: 0.93 },
      }
    : {
        prev: { x: -44, y: 20, rot: -2.2, scale: 0.95 },
        next: { x: 46, y: 30, rot: 2.6, scale: 0.92 },
      }
}

export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [drift, setDrift] = useState(0)
  const [compact, setCompact] = useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth < 640,
  )
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const handleResize = () => setCompact(window.innerWidth < 640)
    window.addEventListener('resize', handleResize, { passive: true })
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (reducedMotion) return

    let ticking = false
    const handleScroll = () => {
      if (ticking || window.innerWidth < 1024) return
      ticking = true
      window.requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 520)
        setDrift(Math.round((y / 520) * 18))
        ticking = false
      })
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [reducedMotion])

  const goTo = (index: number) => {
    setActiveIndex((index + DOC_ORDER.length) % DOC_ORDER.length)
  }

  const offsets = getOffsets(compact)
  const effectiveDrift = reducedMotion ? 0 : drift

  const styleFor = (key: HeroDocKey): CSSProperties => {
    const index = DOC_ORDER.indexOf(key)
    if (index === activeIndex) {
      return {
        zIndex: 30,
        transform: `translate(${-effectiveDrift * 0.4}px, 0px) rotate(0deg) scale(1)`,
        opacity: 1,
      }
    }
    if (index === (activeIndex + 2) % DOC_ORDER.length) {
      return {
        zIndex: 20,
        transform: `translate(${offsets.prev.x - effectiveDrift * 0.7}px, ${offsets.prev.y}px) rotate(${offsets.prev.rot}deg) scale(${offsets.prev.scale})`,
        opacity: 1,
      }
    }
    return {
      zIndex: 10,
      transform: `translate(${offsets.next.x + effectiveDrift * 0.8}px, ${offsets.next.y}px) rotate(${offsets.next.rot}deg) scale(${offsets.next.scale})`,
      opacity: 1,
    }
  }

  const docProps = (key: HeroDocKey) => ({
    style: styleFor(key),
    active: key === DOC_ORDER[activeIndex],
    onSelect: () => goTo(DOC_ORDER.indexOf(key)),
  })

  return (
    <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl pt-gutter-xl pb-section lg:py-section">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-md">
            <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
              YOUR PROFESSIONAL STORY, REIMAGINED
            </span>
            <h1 className="font-headline text-display-xl-mobile md:text-display-xl text-deep-evergreen text-balance">
              Make your work speak before you do.
            </h1>
            <p className="font-body text-body-lg text-secondary-text max-w-prose text-pretty">
              Create thoughtful resumes, compelling cover letters and documents that move your
              career forward.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md">
            <a
              href="#create"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-primary-teal text-on-primary-teal font-body text-label-lg transition-colors duration-150 ease-state-change hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              Build your story
            </a>
            <a
              href="#understand"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-pure-white text-main-text border border-border-hairline font-body text-label-lg transition-colors duration-150 ease-state-change hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              Explore Resumate
            </a>
          </div>

          <div className="pt-gutter-md border-t border-border-hairline flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-label-sm uppercase text-secondary-text">
                Active Exhibition
              </span>
              <div className="flex items-center gap-2">
                <span
                  id="hero-doc-hint"
                  className="font-body text-body-sm text-secondary-text hidden sm:inline"
                >
                  Drag or select to inspect
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    id="hero-prev-btn"
                    aria-label="Previous exhibition document"
                    onClick={() => goTo(activeIndex - 1)}
                    className={NAV_BUTTON_CLASS}
                  >
                    <Icon name="chevron_left" className="text-body-md" />
                  </button>
                  <button
                    type="button"
                    id="hero-next-btn"
                    aria-label="Next exhibition document"
                    onClick={() => goTo(activeIndex + 1)}
                    className={NAV_BUTTON_CLASS}
                  >
                    <Icon name="chevron_right" className="text-body-md" />
                  </button>
                </div>
              </div>
            </div>
            <div role="tablist" aria-label="Hero document gallery" className="flex flex-wrap items-center gap-gutter-xs">
              {DOC_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  id={`hero-tab-${tab.key}`}
                  aria-selected={tab.key === DOC_ORDER[activeIndex]}
                  aria-controls={`doc-${tab.key}`}
                  onClick={() => goTo(DOC_ORDER.indexOf(tab.key))}
                  className={cn(
                    TAB_BASE_CLASS,
                    tab.key === DOC_ORDER[activeIndex] ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS,
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 relative px-1 sm:px-4">
          <div
            id="hero-gallery-stage"
            onPointerDown={(event) => {
              pointerStart.current = { x: event.clientX, y: event.clientY }
            }}
            onPointerUp={(event) => {
              const start = pointerStart.current
              pointerStart.current = null
              if (!start) return
              const dx = event.clientX - start.x
              const dy = event.clientY - start.y
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                goTo(activeIndex + (dx < 0 ? 1 : -1))
              }
            }}
            onPointerCancel={() => {
              pointerStart.current = null
            }}
            className="relative min-h-[520px] sm:min-h-[600px] flex items-center justify-center select-none cursor-grab active:cursor-grabbing touch-pan-y"
          >
            <PortfolioDocument {...docProps('portfolio')} />
            <CoverDocument {...docProps('cover')} />
            <ResumeDocument {...docProps('resume')} />
          </div>
        </div>
      </div>
    </section>
  )
}
