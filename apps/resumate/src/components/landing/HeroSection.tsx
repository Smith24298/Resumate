import { useEffect, useRef, useState } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'motion/react'
import { ArrowRight, ChevronLeft, ChevronRight, MousePointer2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { PATHS } from '../../lib/routes'
import {
  CoverDocument,
  PortfolioDocument,
  ResumeDocument,
  type DocPosition,
  type HeroDocKey,
} from './HeroDocuments'

const DOC_ORDER: HeroDocKey[] = ['resume', 'cover', 'portfolio']

const DOC_TABS: { key: HeroDocKey; label: string }[] = [
  { key: 'resume', label: 'Resume' },
  { key: 'cover', label: 'Cover letter' },
  { key: 'portfolio', label: 'Portfolio' },
]

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.09, delayChildren: 0.08 },
  },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.62, ease: [0.22, 1, 0.36, 1] },
  },
}

function positionFor(index: number, activeIndex: number): DocPosition {
  const offset = (index - activeIndex + DOC_ORDER.length) % DOC_ORDER.length
  if (offset === 0) return 'center'
  return offset === 1 ? 'right' : 'left'
}

export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches,
  )
  const stageRef = useRef<HTMLDivElement | null>(null)
  const reducedMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start end', 'end start'],
  })
  const parallaxY = useTransform(scrollYProgress, [0, 1], [26, -30])
  const parallaxRotate = useTransform(scrollYProgress, [0, 1], [-0.8, 0.8])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)')
    const update = () => setCompact(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const goTo = (index: number) => {
    setActiveIndex((index + DOC_ORDER.length) % DOC_ORDER.length)
  }

  const activeDoc = DOC_ORDER[activeIndex]

  const docProps = (key: HeroDocKey) => {
    const index = DOC_ORDER.indexOf(key)
    return {
      position: positionFor(index, activeIndex),
      compact,
      onSelect: () => goTo(index),
    }
  }

  return (
    <section id="top" className="relative overflow-x-clip">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-gutter-md pb-16 pt-10 md:px-gutter-xl lg:grid-cols-12 lg:gap-gutter-xl lg:py-24">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-7 lg:col-span-5"
        >
          <motion.div variants={itemVariants} className="flex flex-col gap-5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border-hairline bg-pure-white/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary-teal">
              <span className="h-1.5 w-1.5 rounded-full bg-primary-teal" aria-hidden="true" />
              Resumate document studio
            </span>
            <h1 className="max-w-xl font-headline text-[40px] leading-[1.02] tracking-[-0.03em] text-deep-evergreen text-balance sm:text-[52px] lg:text-[60px]">
              Your work deserves a document this considered.
            </h1>
            <p className="max-w-lg font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
              Resumate brings your resume into one calm workspace — with a live preview, honest
              assistance, and an export you can trust. No invented experience, no lost drafts.
            </p>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center"
          >
            <motion.a
              href={PATHS.register}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary-teal px-5 py-3.5 font-body text-label-lg text-on-primary-teal transition-colors hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              Start building
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.a>
            <a
              href="#workspace"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-border-hairline bg-pure-white px-5 py-3.5 font-body text-label-lg text-main-text transition-colors hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2"
            >
              See the workspace
            </a>
          </motion.div>

          <motion.dl
            variants={itemVariants}
            className="grid max-w-lg grid-cols-3 gap-3 border-t border-border-hairline pt-5"
          >
            {[
              { term: 'Documents', detail: 'Resume · letter · portfolio' },
              { term: 'History', detail: 'Every version, restorable' },
              { term: 'Export', detail: 'PDF & JSON' },
            ].map((item) => (
              <div key={item.term} className="flex flex-col gap-1">
                <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                  {item.term}
                </dt>
                <dd className="font-body text-[12.5px] leading-snug text-deep-evergreen">
                  {item.detail}
                </dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative lg:col-span-7"
        >
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-3 -z-10 h-[92%] rounded-[32px] border border-border-hairline/80 bg-soft-mint/45"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(23,111,98,0.14) 1px, transparent 0)',
                backgroundSize: '18px 18px',
              }}
            />

            <motion.div
              aria-hidden="true"
              style={{ y: reducedMotion ? 0 : parallaxY, rotate: reducedMotion ? 0 : parallaxRotate }}
              className="pointer-events-none absolute right-4 top-0 z-40 hidden items-center gap-2 rounded-full border border-border-hairline bg-pure-white/95 px-3 py-1.5 font-body text-[11px] text-secondary-text shadow-paper backdrop-blur sm:flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary-teal" />
              v4 · Autosave preview
            </motion.div>

            <motion.div
              ref={stageRef}
              drag={reducedMotion ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.12}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) < 56) return
                goTo(activeIndex + (info.offset.x < 0 ? 1 : -1))
              }}
              className="relative grid items-start cursor-grab select-none touch-pan-y px-2 pb-2 pt-10 active:cursor-grabbing sm:px-4"
            >
              <PortfolioDocument {...docProps('portfolio')} />
              <CoverDocument {...docProps('cover')} />
              <ResumeDocument {...docProps('resume')} />
            </motion.div>

            <div className="relative z-40 mt-2 flex items-center justify-between gap-3 px-1 sm:px-4">
              <span className="inline-flex items-center gap-1.5 font-body text-[11px] text-secondary-text">
                <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
                Preview the document set
              </span>

              <div className="flex items-center gap-1.5">
                <motion.button
                  type="button"
                  aria-label="Previous document"
                  onClick={() => goTo(activeIndex - 1)}
                  whileTap={{ scale: 0.92 }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-hairline bg-pure-white text-deep-evergreen transition-colors hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </motion.button>
                <motion.button
                  type="button"
                  aria-label="Next document"
                  onClick={() => goTo(activeIndex + 1)}
                  whileTap={{ scale: 0.92 }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border-hairline bg-pure-white text-deep-evergreen transition-colors hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </motion.button>
              </div>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Document gallery"
            className="mt-4 flex scroll-mt-24 flex-wrap items-center justify-center gap-1 rounded-lg border border-border-hairline bg-pure-white/80 p-1.5 backdrop-blur"
          >
            {DOC_TABS.map((tab, index) => {
              const isActive = tab.key === activeDoc
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`hero-doc-${tab.key}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => goTo(index)}
                  onKeyDown={(event) => {
                    const count = DOC_ORDER.length
                    let nextIndex: number
                    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count
                    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count
                    else if (event.key === 'Home') nextIndex = 0
                    else if (event.key === 'End') nextIndex = count - 1
                    else return

                    event.preventDefault()
                    goTo(nextIndex)
                    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
                      '[role="tab"]',
                    )
                    tabs?.[nextIndex]?.focus()
                  }}
                  className={cn(
                    'relative flex-1 rounded-md px-3 py-2 font-body text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal sm:flex-none sm:px-5',
                    isActive ? 'text-on-deep-evergreen' : 'text-secondary-text hover:text-deep-evergreen',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="hero-doc-tab"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-deep-evergreen"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </motion.div>
      </div>
    </section>
  )
}
