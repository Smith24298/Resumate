import {
  BarChart2,
  FileCode,
  LayoutDashboard,
  SplitSquareHorizontal,
  Wand2,
} from 'lucide-react'

const heroFeatures = [
  {
    icon: BarChart2,
    title: 'Role-aware review',
    description:
      'Compare your experience with the language of a role and see which points need a clearer example.',
    stat: 'Later phase',
    statLabel: 'planned, not available yet',
  },
  {
    icon: SplitSquareHorizontal,
    title: 'Guided tailoring',
    description:
      'Keep one source of truth and make deliberate edits for each application without starting over.',
    stat: 'Later phase',
    statLabel: 'planned, not available yet',
  },
]

const secondaryFeatures = [
  {
    icon: Wand2,
    title: 'Focused edits',
    description: 'Change what the role calls for and leave the rest intact.',
  },
  {
    icon: FileCode,
    title: 'Clean layout',
    description: 'Shape a document that is easy for a recruiter to scan.',
  },
  {
    icon: LayoutDashboard,
    title: 'One workspace',
    description: 'Keep drafts and versions together instead of across folders.',
  },
]

export function Features() {
  return (
    <section className="rm-section rm-section--white" id="features">
      <div className="rm-container">
        <div className="rm-section-head">
          <p className="rm-eyebrow">The Plan</p>
          <h2>A calmer way to prepare a resume</h2>
          <p>
            These capabilities are planned. Phase 1 provides account access
            only.
          </p>
        </div>

        <div className="rm-card-grid rm-card-grid--two rm-feature-group">
          {heroFeatures.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="rm-card rm-card--muted" key={feature.title}>
                <span className="rm-card__tag">Planned</span>
                <span className="rm-icon-tile" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <div className="rm-card__footer">
                  <strong>{feature.stat}</strong>
                  <span>{feature.statLabel}</span>
                </div>
              </article>
            )
          })}
        </div>

        <div className="rm-card-grid rm-card-grid--three">
          {secondaryFeatures.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="rm-card" key={feature.title}>
                <span className="rm-icon-tile" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
