import { useState } from 'react'
import { Icon } from '../Icon'
import { Reveal } from '../Reveal'

export function CollaborateSection() {
  const [resolved, setResolved] = useState(false)

  return (
    <section
      id="collaborate"
      className="scroll-mt-20 border-t border-border-hairline bg-warm-off-white py-section"
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl">
        <div className="max-w-2xl mx-auto text-center mb-gutter-xl flex flex-col items-center gap-gutter-sm">
          <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
            04 / COLLABORATE
          </span>
          <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-deep-evergreen text-balance">
            Some of the best improvements come from another perspective.
          </h2>
          <p className="font-body text-body-lg text-secondary-text text-pretty">
            Share your work and make room for useful feedback.
          </p>
        </div>

        <div className="bg-pure-white border border-border-hairline rounded-md overflow-hidden shadow-paper">
          <div className="px-gutter-lg py-3.5 border-b border-border-hairline bg-light-surface-container-low flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-2 h-2 rounded-full bg-primary-teal" aria-hidden="true" />
              <span className="font-body text-label-lg text-deep-evergreen">
                Alex_Morgan_Resume_v4
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-pure-white border border-border-hairline font-body text-label-sm text-secondary-text">
                Shared · Review Mode
              </span>
            </div>

            <div className="flex items-center gap-gutter-md">
              <div className="flex items-center gap-1.5" aria-label="Document reviewers">
                <span
                  className="w-8 h-8 rounded-full bg-deep-evergreen text-on-deep-evergreen border-2 border-pure-white inline-flex items-center justify-center font-body text-label-sm"
                  title="Alex Morgan (Owner)"
                >
                  AM
                </span>
                <span
                  className="w-8 h-8 rounded-full bg-soft-mint text-on-soft-mint border-2 border-pure-white inline-flex items-center justify-center font-body text-label-sm"
                  title="Elena Vance (Reviewer)"
                >
                  EV
                </span>
                <span
                  className="w-8 h-8 rounded-full bg-primary-teal text-on-primary-teal border-2 border-pure-white inline-flex items-center justify-center font-body text-label-sm"
                  title="Marcus Reid (Mentor)"
                >
                  MR
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-pure-white border border-border-hairline font-body text-label-md text-deep-evergreen">
                <Icon name="share" className="text-body-md text-primary-teal" />
                Share link
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            <Reveal className="lg:col-span-8 p-gutter-lg md:p-gutter-xl border-b lg:border-b-0 lg:border-r border-border-hairline bg-warm-off-white/40">
              <article className="h-full bg-pure-white border border-border-hairline rounded p-gutter-lg md:p-gutter-xl shadow-paper">
                <div className="flex items-baseline justify-between border-b border-border-hairline pb-3 mb-4">
                  <div>
                    <h3 className="font-headline text-headline-sm text-deep-evergreen">
                      Alex Morgan
                    </h3>
                    <p className="font-body text-body-sm text-primary-teal">
                      Senior Software Engineer
                    </p>
                  </div>
                  <span className="font-mono text-label-sm text-secondary-text">Draft v4</span>
                </div>

                <div className="flex flex-col gap-4">
                  <div>
                    <span className="font-mono text-label-sm uppercase text-secondary-text block mb-1">
                      Experience · CloudScale Systems
                    </span>
                    <p className="font-body text-body-sm text-secondary-text mb-2">
                      Led backend platform reliability and core developer APIs.
                    </p>
                    <div className="p-3 rounded-sm bg-soft-mint/60 border-l-2 border-primary-teal">
                      <p className="font-body text-body-md text-deep-evergreen">
                        Architected distributed rate-limiting service across regional API gateways
                        to protect downstream databases during traffic spikes.
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="font-mono text-label-sm uppercase text-secondary-text block mb-1">
                      Experience · Veridian Data
                    </span>
                    <p className="font-body text-body-sm text-secondary-text">
                      Maintained schema migrations and automated integration test suites for billing
                      pipelines.
                    </p>
                  </div>
                </div>
              </article>
            </Reveal>

            <aside className="lg:col-span-4 p-gutter-lg flex flex-col justify-between gap-gutter-lg bg-pure-white">
              <div className="flex flex-col gap-gutter-md">
                <span className="font-mono text-label-sm uppercase text-secondary-text">
                  Contextual Feedback
                </span>
                <article className="bg-warm-off-white border border-border-hairline rounded-md p-gutter-md">
                  <header className="flex items-center gap-2.5 mb-2.5">
                    <span className="w-7 h-7 rounded-full bg-soft-mint text-on-soft-mint inline-flex items-center justify-center font-body text-label-sm">
                      EV
                    </span>
                    <div>
                      <h4 className="font-body text-label-md text-deep-evergreen">Elena Vance</h4>
                      <p className="font-body text-label-sm text-secondary-text">
                        Engineering Manager · 14m ago
                      </p>
                    </div>
                  </header>
                  <p className="font-body text-body-sm text-main-text mb-3">
                    &ldquo;Could you add a measurable result here? For example, the p99 latency
                    improvement or error-rate drop.&rdquo;
                  </p>
                  <footer className="flex items-center gap-2">
                    <button
                      type="button"
                      id="resolve-comment-btn"
                      onClick={() => setResolved((value) => !value)}
                      className="px-3 py-1.5 rounded-sm bg-primary-teal text-on-primary-teal font-body text-label-sm hover:bg-secondary-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
                    >
                      {resolved ? 'Reopen' : 'Mark resolved'}
                    </button>
                    <span id="comment-status" className="font-body text-label-sm text-secondary-text">
                      {resolved ? 'Resolved' : 'Open'}
                    </span>
                  </footer>
                </article>
              </div>

              <div className="border-t border-border-hairline pt-gutter-md flex flex-col gap-2.5">
                <span className="font-mono text-label-sm uppercase text-secondary-text">
                  Sharing Permissions
                </span>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-main-text">Elena Vance</span>
                  <span className="font-mono text-label-sm text-primary-teal">Can comment</span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="text-main-text">Marcus Reid</span>
                  <span className="font-mono text-label-sm text-secondary-text">Can view</span>
                </div>
                <div className="flex items-center justify-between text-body-sm pt-1 border-t border-border-hairline">
                  <span className="text-secondary-text">Private link</span>
                  <span className="font-mono text-label-sm text-deep-evergreen">Restricted</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  )
}
