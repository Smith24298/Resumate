import { Briefcase, GraduationCap, RefreshCw } from 'lucide-react'

const audiences = [
  {
    icon: GraduationCap,
    title: 'Students',
    body: 'Start with a clear account and a workspace designed for a first resume.',
  },
  {
    icon: Briefcase,
    title: 'Job seekers',
    body: 'Prepare each application deliberately instead of rewriting the same details.',
  },
  {
    icon: RefreshCw,
    title: 'Career changers',
    body: 'Reframe experience around the role you want next, with guidance you can review.',
  },
]

export function WhoItsFor() {
  return (
    <section className="rm-section rm-section--muted" id="who-its-for">
      <div className="rm-container">
        <div className="rm-section-head">
          <p className="rm-eyebrow">Who It’s For</p>
          <h2>Built for people preparing their next application</h2>
          <p>
            Account access is available now. The resume workspace is planned
            for a later phase.
          </p>
        </div>

        <div className="rm-card-grid rm-card-grid--three">
          {audiences.map((audience) => {
            const Icon = audience.icon
            return (
              <article className="rm-card" key={audience.title}>
                <span className="rm-icon-tile" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{audience.title}</h3>
                <p>{audience.body}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
