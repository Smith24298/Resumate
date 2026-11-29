import { useState } from 'react'
import { Icon } from '../Icon'
import { cn } from '../../lib/cn'

type SectionKey = 'summary' | 'experience' | 'skills'
type TemplateKey = 'editorial' | 'minimal' | 'technical'

const SECTION_ITEMS: { key: SectionKey; label: string; meta: string }[] = [
  { key: 'summary', label: 'Professional Summary', meta: 'Active' },
  { key: 'experience', label: 'Work Experience', meta: '2 roles' },
  { key: 'skills', label: 'Technical Skills', meta: '6 items' },
]

const SECTION_BUTTON_BASE =
  'editor-sec-btn flex items-center justify-between px-3 py-2 rounded-sm text-body-sm font-medium text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'
const SECTION_BUTTON_ACTIVE =
  'bg-pure-white border border-primary-teal text-deep-evergreen'
const SECTION_BUTTON_INACTIVE =
  'hover:bg-pure-white border border-transparent text-secondary-text hover:text-deep-evergreen'

const TEMPLATE_BUTTON_BASE =
  'tpl-btn p-2.5 rounded-sm text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal'
const TEMPLATE_BUTTON_ACTIVE = 'border border-primary-teal bg-soft-mint/50'
const TEMPLATE_BUTTON_INACTIVE =
  'border border-border-hairline bg-warm-off-white hover:border-primary-teal'

const PREVIEW_BLOCK_BASE =
  'editor-preview-block p-3 -mx-3 rounded-sm transition-colors'
const PREVIEW_BLOCK_INACTIVE = 'border border-transparent mb-4'
const PREVIEW_BLOCK_ACTIVE =
  'bg-soft-mint/35 border border-fresh-mint/50 mb-4'

const HEADER_CLASSES: Record<TemplateKey, string> = {
  editorial:
    'border-b-2 border-deep-evergreen pb-4 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2',
  minimal:
    'border-b border-border-hairline pb-4 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2',
  technical:
    'border-b-2 border-primary-teal pb-4 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2 bg-warm-off-white/60 -mx-4 px-4 pt-3 rounded-sm',
}

export function CreateSection() {
  const [activeSection, setActiveSection] = useState<SectionKey>('summary')
  const [template, setTemplate] = useState<TemplateKey>('editorial')

  return (
    <section id="create" className="scroll-mt-20 border-t border-border-hairline bg-pure-white py-section">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-4 flex flex-col gap-gutter-lg lg:sticky lg:top-24">
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
                01 / CREATE
              </span>
              <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-evergreen text-balance">
                A blank page is just the beginning.
              </h2>
              <p className="font-body text-body-md text-secondary-text text-pretty">
                Build a professional resume that reflects your experience, your strengths and the
                work you want to do next.
              </p>
            </div>

            <div className="bg-warm-off-white border border-border-hairline rounded-md p-gutter-md flex flex-col gap-gutter-sm">
              <span className="font-mono text-label-sm uppercase text-secondary-text">
                Document Sections
              </span>
              <div className="flex flex-col gap-1" id="editor-section-list">
                {SECTION_ITEMS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    data-editor-sec={item.key}
                    aria-pressed={activeSection === item.key}
                    onClick={() => setActiveSection(item.key)}
                    className={cn(
                      SECTION_BUTTON_BASE,
                      activeSection === item.key
                        ? SECTION_BUTTON_ACTIVE
                        : SECTION_BUTTON_INACTIVE,
                    )}
                  >
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        'font-mono text-label-sm',
                        activeSection === item.key ? 'text-primary-teal' : 'text-secondary-text',
                      )}
                    >
                      {item.meta}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-label-sm uppercase text-secondary-text">
                Template Layout
              </span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                <button
                  type="button"
                  data-template="editorial"
                  aria-pressed={template === 'editorial'}
                  onClick={() => setTemplate('editorial')}
                  className={cn(
                    TEMPLATE_BUTTON_BASE,
                    template === 'editorial'
                      ? TEMPLATE_BUTTON_ACTIVE
                      : TEMPLATE_BUTTON_INACTIVE,
                  )}
                >
                  <div className="w-full h-1.5 bg-deep-evergreen rounded-sm mb-1.5" />
                  <div className="w-2/3 h-1 bg-primary-teal rounded-sm mb-1" />
                  <span className="font-body text-label-sm text-deep-evergreen block">
                    Editorial
                  </span>
                </button>
                <button
                  type="button"
                  data-template="minimal"
                  aria-pressed={template === 'minimal'}
                  onClick={() => setTemplate('minimal')}
                  className={cn(
                    TEMPLATE_BUTTON_BASE,
                    template === 'minimal' ? TEMPLATE_BUTTON_ACTIVE : TEMPLATE_BUTTON_INACTIVE,
                  )}
                >
                  <div className="w-full h-1.5 bg-secondary-text rounded-sm mb-1.5" />
                  <div className="w-1/2 h-1 bg-border-hairline rounded-sm mb-1" />
                  <span className="font-body text-label-sm text-main-text block">Minimal</span>
                </button>
                <button
                  type="button"
                  data-template="technical"
                  aria-pressed={template === 'technical'}
                  onClick={() => setTemplate('technical')}
                  className={cn(
                    TEMPLATE_BUTTON_BASE,
                    template === 'technical' ? TEMPLATE_BUTTON_ACTIVE : TEMPLATE_BUTTON_INACTIVE,
                  )}
                >
                  <div className="flex gap-1 mb-1.5">
                    <div className="w-1/3 h-2.5 bg-deep-evergreen rounded-sm" />
                    <div className="w-2/3 h-2.5 bg-border-hairline rounded-sm" />
                  </div>
                  <span className="font-body text-label-sm text-main-text block">Technical</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-warm-off-white border border-border-hairline rounded-md overflow-hidden shadow-paper">
            <div className="bg-pure-white border-b border-border-hairline px-gutter-md py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <Icon name="description" className="text-primary-teal text-title-md" />
                <span className="font-body text-label-lg text-deep-evergreen">
                  Alex_Morgan_Senior_Backend.res
                </span>
                <span className="px-2 py-0.5 rounded-full bg-soft-mint text-on-soft-mint font-body text-label-sm">
                  Saved
                </span>
              </div>
              <div className="flex items-center gap-1 border border-border-hairline rounded-sm p-0.5 bg-warm-off-white">
                <span className="px-2 py-1 text-label-sm font-bold text-deep-evergreen bg-pure-white rounded-sm">
                  B
                </span>
                <span className="px-2 py-1 text-label-sm italic text-secondary-text">I</span>
                <Icon
                  name="format_list_bulleted"
                  className="text-body-md text-secondary-text px-1.5"
                />
                <span className="w-px h-4 bg-border-hairline mx-1" />
                <span className="px-2 py-1 font-mono text-label-sm text-secondary-text">
                  Inter · 10.5pt
                </span>
              </div>
            </div>

            <div className="p-gutter-md md:p-gutter-xl flex justify-center">
              <article
                id="editor-live-doc"
                className="w-full max-w-2xl bg-pure-white border border-border-hairline rounded p-gutter-lg md:p-gutter-xl shadow-paper transition-all duration-[320ms]"
              >
                <div id="editor-doc-header" className={HEADER_CLASSES[template]}>
                  <div>
                    <h3 className="font-headline text-headline-md text-deep-evergreen">
                      Alex Morgan
                    </h3>
                    <p className="font-body text-body-md font-medium text-primary-teal">
                      Senior Software Engineer
                    </p>
                  </div>
                  <div className="font-body text-body-sm text-secondary-text sm:text-right">
                    <div>San Francisco, CA</div>
                    <div>alex.morgan@resumate.demo · +1 (415) 555-0148</div>
                  </div>
                </div>

                <div
                  id="ed-sec-summary"
                  className={cn(
                    PREVIEW_BLOCK_BASE,
                    activeSection === 'summary' ? PREVIEW_BLOCK_ACTIVE : PREVIEW_BLOCK_INACTIVE,
                  )}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-label-sm uppercase text-primary-teal">
                      Professional Summary
                    </span>
                    <span className="font-mono text-label-sm text-primary-teal">
                      {activeSection === 'summary' ? 'Editing' : ''}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-main-text leading-relaxed">
                    Backend systems engineer with 6+ years building high-throughput APIs, optimizing
                    PostgreSQL storage layers, and leading reliability initiatives across
                    distributed cloud services.
                  </p>
                </div>

                <div
                  id="ed-sec-experience"
                  className={cn(
                    PREVIEW_BLOCK_BASE,
                    activeSection === 'experience' ? PREVIEW_BLOCK_ACTIVE : PREVIEW_BLOCK_INACTIVE,
                  )}
                >
                  <span className="font-mono text-label-sm uppercase text-secondary-text block mb-2">
                    Experience
                  </span>
                  <div className="flex flex-col gap-3">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-body text-body-md font-semibold text-deep-evergreen">
                          CloudScale Systems — Senior Software Engineer
                        </span>
                        <span className="font-mono text-label-sm text-secondary-text">
                          2023 – Present
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1.5 font-body text-body-sm text-secondary-text list-disc pl-4">
                        <li>
                          Designed and developed Python &amp; Go backend APIs handling 18,000
                          requests/sec with 99.98% uptime.
                        </li>
                        <li>
                          Optimized PostgreSQL query plans and table partitioning, reducing p95 read
                          latency by 42%.
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div
                  id="ed-sec-skills"
                  className={cn(
                    PREVIEW_BLOCK_BASE,
                    activeSection === 'skills' ? PREVIEW_BLOCK_ACTIVE : PREVIEW_BLOCK_INACTIVE,
                  )}
                >
                  <span className="font-mono text-label-sm uppercase text-secondary-text block mb-2">
                    Core Competencies
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['Python', 'PostgreSQL', 'API Design', 'Distributed Systems', 'Go', 'Kubernetes'].map(
                      (skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-sm bg-warm-off-white border border-border-hairline font-body text-label-sm text-main-text"
                        >
                          {skill}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
