export type AuthShowcaseVariant = 'login' | 'register'

export function AuthShowcase({ variant }: { variant: AuthShowcaseVariant }) {
  return (
    <aside className="lg:col-span-6 bg-deep-evergreen text-on-deep-evergreen p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-xl border-t lg:border-t-0 lg:border-l border-dark-outline">
      <div className="max-w-lg mx-auto w-full flex items-center justify-between">
        <span className="font-mono text-label-sm uppercase tracking-wider text-fresh-mint">
          {variant === 'login' ? 'EDITORIAL DOCUMENT STUDIO' : 'YOUR DOCUMENT COLLECTION'}
        </span>
        <span className="font-mono text-label-sm text-dark-on-surface-variant">
          {variant === 'login' ? '01 / WORKSPACE' : '02 / NEW WORKSPACE'}
        </span>
      </div>

      {variant === 'login' ? <LoginShowcase /> : <RegisterShowcase />}

      <div className="max-w-lg mx-auto w-full border-t border-dark-outline pt-gutter-md">
        <p className="font-headline text-headline-sm text-on-deep-evergreen text-balance">
          {variant === 'login'
            ? 'Your professional story deserves better tools.'
            : 'More than a resume template.'}
        </p>
        <p className="font-body text-body-sm text-dark-on-surface-variant mt-1">
          {variant === 'login'
            ? 'Pick up right where you left off—resumes, cover letters, and role alignment notes in one calm workspace.'
            : 'Build, compare against real roles, and refine every document in one calm, intentional workspace.'}
        </p>
      </div>
    </aside>
  )
}

function LoginShowcase() {
  return (
    <div className="max-w-lg mx-auto w-full relative py-gutter-md">
      <div
        className="hidden sm:block absolute -top-3 right-2 w-[88%] bg-warm-off-white text-main-text rounded p-gutter-lg border border-border-hairline shadow-auth"
        style={{ transform: 'rotate(2deg)' }}
      >
        <div className="flex items-center justify-between border-b border-border-hairline pb-2 mb-2">
          <span className="font-mono text-label-sm uppercase text-primary-teal">
            02 / COVER LETTER
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Northstar Infrastructure
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Tailored letter linked to Senior Backend Engineer role...
        </p>
      </div>

      <article className="relative bg-pure-white text-main-text rounded p-gutter-lg sm:p-gutter-xl border border-border-hairline shadow-auth">
        <div className="flex items-center justify-between border-b border-border-hairline pb-2.5 mb-4">
          <span className="font-mono text-label-sm uppercase text-primary-teal">01 / RESUME</span>
          <span className="px-2 py-0.5 rounded-full bg-soft-mint text-on-soft-mint font-body text-label-sm">
            Draft v4
          </span>
        </div>
        <div className="pb-3 mb-3 border-b border-deep-evergreen flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-deep-evergreen">Alex Morgan</h2>
            <p className="font-body text-body-sm font-medium text-primary-teal">
              Senior Software Engineer
            </p>
          </div>
          <span className="font-body text-label-sm text-secondary-text">San Francisco, CA</span>
        </div>
        <div className="flex flex-col gap-2.5">
          <div>
            <span className="font-mono text-label-sm uppercase text-secondary-text block mb-1">
              Experience
            </span>
            <p className="font-body text-body-sm text-main-text font-medium">
              CloudScale Systems · 2023 – Present
            </p>
            <p className="font-body text-body-sm text-secondary-text">
              Architected Python &amp; Go APIs serving 18,000 req/s and reduced p95 PostgreSQL latency
              by 42%.
            </p>
          </div>
          <div className="pt-2 border-t border-border-hairline flex flex-wrap gap-1.5">
            {['Python', 'PostgreSQL', 'API Design'].map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-sm bg-warm-off-white border border-border-hairline font-body text-label-sm text-main-text"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      </article>
    </div>
  )
}

function RegisterShowcase() {
  return (
    <div className="max-w-lg mx-auto w-full relative py-gutter-md">
      <article className="bg-pure-white text-main-text rounded p-gutter-lg sm:p-gutter-xl border border-border-hairline shadow-auth flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between border-b border-border-hairline pb-2.5">
          <span className="font-mono text-label-sm uppercase text-primary-teal">
            01 / RESUME TEMPLATE
          </span>
          <span className="px-2 py-0.5 rounded-full bg-soft-mint text-on-soft-mint font-body text-label-sm">
            Editorial
          </span>
        </div>

        <div className="flex flex-col gap-3">
          <div className="p-3 rounded-sm bg-warm-off-white border border-border-hairline">
            <span className="font-mono text-label-sm uppercase text-secondary-text block mb-1">
              Header &amp; Role Focus
            </span>
            <div className="font-headline text-title-md text-deep-evergreen">
              Your Name &amp; Title
            </div>
            <p className="font-body text-body-sm text-secondary-text mt-0.5">
              Clean contact hierarchy and concise positioning statement.
            </p>
          </div>

          <div className="p-3 rounded-sm bg-soft-mint/45 border border-fresh-mint/50">
            <div className="flex items-center justify-between mb-1">
              <span className="font-mono text-label-sm uppercase text-primary-teal">
                Experience &amp; Impact
              </span>
              <span className="font-mono text-label-sm text-primary-teal">Guided clarity</span>
            </div>
            <p className="font-body text-body-sm text-main-text">
              Turn day-to-day responsibilities into clear, measurable outcomes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-sm bg-warm-off-white border border-border-hairline">
              <span className="font-mono text-label-sm text-primary-teal block">02 / COVER LETTER</span>
              <span className="font-body text-body-sm text-deep-evergreen font-medium">
                Role-aligned narrative
              </span>
            </div>
            <div className="p-2.5 rounded-sm bg-warm-off-white border border-border-hairline">
              <span className="font-mono text-label-sm text-primary-teal block">03 / PORTFOLIO</span>
              <span className="font-body text-body-sm text-deep-evergreen font-medium">
                Selected work briefs
              </span>
            </div>
          </div>
        </div>
      </article>
    </div>
  )
}
