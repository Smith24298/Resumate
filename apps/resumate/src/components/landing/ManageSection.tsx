import { useId, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  Copy,
  Download,
  FileJson2,
  History,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { cn } from '../../lib/cn'
import { Reveal } from '../Reveal'

type LibraryItem = {
  id: string
  title: string
  meta: string
  updated: string
  format: 'pdf' | 'json'
}

const LIBRARY: LibraryItem[] = [
  {
    id: 'resume',
    title: 'Alex Morgan — Senior Backend',
    meta: 'Primary resume',
    updated: 'Updated 2 minutes ago',
    format: 'pdf',
  },
  {
    id: 'resume-tailored',
    title: 'Northstar — Staff Backend',
    meta: 'Tailored resume',
    updated: 'Updated yesterday',
    format: 'pdf',
  },
  {
    id: 'archive',
    title: 'Resume archive — 2025',
    meta: 'Imported JSON',
    updated: 'Updated Sep 2026',
    format: 'json',
  },
]

const CAPABILITIES = [
  {
    icon: Search,
    title: 'Find the right draft',
    detail: 'Search by title, then sort by recently updated or name. Filtering happens before you open a document.',
  },
  {
    icon: Copy,
    title: 'Duplicate and tailor',
    detail: 'Copy a resume before adapting it to a role. The original stays intact and ready to reuse.',
  },
  {
    icon: Trash2,
    title: 'Delete with intent',
    detail: 'Removing a resume asks for confirmation, so a passing cleanup never becomes a lost application.',
  },
  {
    icon: Download,
    title: 'Take it with you',
    detail: 'Export a PDF that matches the preview, or download the structured JSON and keep full ownership.',
  },
] as const

const ROADMAP = [
  {
    icon: History,
    title: 'Version history',
    detail: 'Every saved revision, restorable side by side.',
    status: 'In development',
  },
  {
    icon: Share2,
    title: 'Review links',
    detail: 'Share a read-only draft with a mentor or hiring partner.',
    status: 'In development',
  },
] as const

export function ManageSection() {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(LIBRARY[0].id)
  const inputId = useId()

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return LIBRARY
    return LIBRARY.filter((item) =>
      `${item.title} ${item.meta}`.toLowerCase().includes(needle),
    )
  }, [query])

  return (
    <section
      id="manage"
      className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end lg:gap-gutter-xl">
          <Reveal className="lg:col-span-6">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-teal">
              04 / Document management
            </span>
            <h2 className="mt-4 max-w-xl font-headline text-[34px] leading-[1.06] tracking-[-0.02em] text-deep-evergreen text-balance sm:text-[44px]">
              A library that behaves like one.
            </h2>
            <p className="mt-5 max-w-lg font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
              Your resumes live behind your account, not in a downloads folder. Search, sort, copy,
              rename, and remove documents without losing the thread of an application.
            </p>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-6">
            <ul className="grid grid-cols-1 gap-x-gutter-lg gap-y-4 sm:grid-cols-2">
              {CAPABILITIES.map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-hairline bg-warm-off-white text-primary-teal">
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-body text-[13px] font-semibold text-deep-evergreen">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-body text-[12px] leading-relaxed text-secondary-text">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delayMs={120} className="mt-12 md:mt-16">
          <div className="overflow-hidden rounded-2xl border border-border-hairline bg-warm-off-white/60 shadow-paper">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-pure-white px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-deep-evergreen text-[10px] font-semibold text-on-deep-evergreen">
                  R
                </span>
                <span className="font-body text-[12.5px] font-medium text-deep-evergreen">
                  Example workspace
                </span>
                <span className="rounded-full bg-soft-mint px-2 py-0.5 font-body text-[10.5px] text-on-soft-mint">
                  {LIBRARY.length} documents
                </span>
              </div>

              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-secondary-text">
                <span className="inline-flex items-center gap-1 rounded-sm border border-border-hairline bg-warm-off-white px-2 py-1">
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  Recently updated
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="border-b border-border-hairline p-4 sm:p-5 lg:col-span-8 lg:border-b-0 lg:border-r">
                <label
                  htmlFor={inputId}
                  className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text"
                >
                  Search documents
                </label>
                <div className="relative mt-2">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-text"
                    aria-hidden="true"
                  />
                  <input
                    id={inputId}
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by title or context"
                    className="w-full rounded-md border border-border-hairline bg-pure-white py-2.5 pl-9 pr-3 font-body text-[12.5px] text-main-text placeholder:text-secondary-text/70 focus-visible:border-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal/30"
                  />
                </div>

                <ul aria-label="Resume library" className="mt-3 flex flex-col gap-1.5">
                  {visible.length === 0 ? (
                    <li className="rounded-lg border border-dashed border-border-hairline px-4 py-8 text-center">
                      <p className="font-body text-[12.5px] font-medium text-deep-evergreen">
                        No documents match “{query}”.
                      </p>
                      <p className="mt-1 font-body text-[11.5px] text-secondary-text">
                        Clear the search to see every resume in this workspace.
                      </p>
                    </li>
                  ) : (
                    visible.map((item) => {
                      const isSelected = selectedId === item.id
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedId(item.id)}
                            className={cn(
                              'relative flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                              isSelected
                                ? 'border-primary-teal/60 bg-soft-mint/50'
                                : 'border-border-hairline bg-pure-white hover:border-primary-teal/50',
                            )}
                          >
                            <span
                              className={cn(
                                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
                                isSelected
                                  ? 'border-primary-teal/40 bg-pure-white text-primary-teal'
                                  : 'border-border-hairline bg-warm-off-white text-secondary-text',
                              )}
                            >
                              <FileJson2 className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-body text-[12.5px] font-semibold text-deep-evergreen">
                                {item.title}
                              </span>
                              <span className="mt-0.5 block font-body text-[11px] text-secondary-text">
                                {item.meta} · {item.updated}
                              </span>
                            </span>
                            <span className="shrink-0 rounded-sm border border-border-hairline bg-warm-off-white px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-secondary-text">
                              {item.format}
                            </span>
                          </button>
                        </li>
                      )
                    })
                  )}
                </ul>
              </div>

              <aside className="flex flex-col gap-3 p-4 sm:p-5 lg:col-span-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-text">
                  Document details
                </span>
                <div className="rounded-lg border border-border-hairline bg-pure-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-mint px-2 py-0.5 font-body text-[10.5px] text-on-soft-mint">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary-teal" aria-hidden="true" />
                      Saved
                    </span>
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-secondary-text">
                      Autosave on
                    </span>
                  </div>
                  <p className="mt-3 font-body text-[13px] font-semibold text-deep-evergreen">
                    {LIBRARY.find((item) => item.id === selectedId)?.title}
                  </p>
                  <p className="mt-1 font-body text-[11.5px] leading-relaxed text-secondary-text">
                    Open the editor to update sections, switch templates, or export the current
                    version as PDF or JSON.
                  </p>
                  <div className="mt-4 flex flex-col gap-1.5 border-t border-border-hairline pt-3 font-body text-[11px] text-secondary-text">
                    <span className="flex items-center justify-between gap-2">
                      <span>Rename</span>
                      <span className="font-mono text-[10px] text-deep-evergreen">Available</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span>Duplicate</span>
                      <span className="font-mono text-[10px] text-deep-evergreen">Available</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span>Delete</span>
                      <span className="font-mono text-[10px] text-deep-evergreen">
                        Confirmation required
                      </span>
                    </span>
                  </div>
                </div>

                <p className="mt-auto font-body text-[10.5px] leading-relaxed text-secondary-text">
                  Documents are scoped to your account. A document you do not own is treated as if
                  it does not exist.
                </p>
              </aside>
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={160} className="mt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ROADMAP.map((item) => (
              <motion.div
                key={item.title}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-start gap-3 rounded-xl border border-dashed border-border-hairline bg-warm-off-white/70 p-4"
              >
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-hairline bg-pure-white text-secondary-text">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-body text-[12.5px] font-semibold text-deep-evergreen">
                      {item.title}
                    </h3>
                    <span className="rounded-full border border-border-hairline bg-pure-white px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-secondary-text">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 font-body text-[11.5px] leading-relaxed text-secondary-text">
                    {item.detail}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
