import { AlertTriangle, ChevronDown, Clock, X } from 'lucide-react'

const painCards = [
  {
    icon: X,
    title: 'You rewrite from scratch. Every. Time.',
    stinger: 'Even when nothing actually changed.',
    body: 'The same experience gets reshaped by hand for every deadline.',
  },
  {
    icon: AlertTriangle,
    title: 'Scores without an explanation are not useful.',
    stinger: 'A number alone does not tell you what to fix.',
    body: 'Opaque tools can leave you guessing which words mattered and why.',
  },
  {
    icon: Clock,
    title: 'Every job description feels like a restart.',
    stinger: 'You are not bad at resumes — you are just exhausted.',
    body: 'Hours spent on the same bullet points, with no clear system behind them.',
  },
]

export function ProblemSolution() {
  return (
    <section className="rm-section rm-section--white" id="problem">
      <div className="rm-container">
        <div className="rm-section-head">
          <p className="rm-eyebrow">The Problem</p>
          <h2>Resume writing should not feel like guesswork.</h2>
        </div>

        <div className="rm-card-grid rm-card-grid--three rm-feature-group">
          {painCards.map((card) => {
            const Icon = card.icon
            return (
              <article className="rm-card rm-card--muted" key={card.title}>
                <span className="rm-icon-tile" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3>{card.title}</h3>
                <p className="rm-card__stinger">{card.stinger}</p>
                <p>{card.body}</p>
              </article>
            )
          })}
        </div>

        <div className="rm-problem-arrow" aria-hidden="true">
          <ChevronDown size={16} />
        </div>

        <div className="rm-solution">
          <p>
            Resumate starts with secure account access. Drafting, review,
            tailoring, and export are planned for later phases.
          </p>
        </div>
      </div>
    </section>
  )
}
