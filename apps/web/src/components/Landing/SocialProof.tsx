import { Compass, EyeOff, ShieldCheck } from 'lucide-react'

const principles = [
  {
    icon: ShieldCheck,
    title: 'Secure access',
    body: 'Sessions are managed by the backend in HttpOnly cookies.',
  },
  {
    icon: EyeOff,
    title: 'Honest scope',
    body: 'We say what is available now and what is still planned.',
  },
  {
    icon: Compass,
    title: 'Deliberate tools',
    body: 'The roadmap favors clear guidance over opaque scores.',
  },
]

const facts = [
  { value: 'Phase 1', label: 'Account access' },
  { value: 'HttpOnly', label: 'Cookie-based sessions' },
  { value: 'Roadmap', label: 'Resume tools planned' },
]

export function SocialProof() {
  return (
    <section className="rm-section rm-section--white">
      <div className="rm-container">
        <div className="rm-section-head">
          <p className="rm-eyebrow">Our Approach</p>
          <h2>No invented scores. No borrowed testimonials.</h2>
          <p>Resumate is early. Here is what you can rely on in Phase 1.</p>
        </div>

        <div className="rm-proof-stats">
          {facts.map((fact) => (
            <div className="rm-proof-stat" key={fact.value}>
              <strong>{fact.value}</strong>
              <span>{fact.label}</span>
            </div>
          ))}
        </div>

        <div className="rm-proof-rule" aria-hidden="true" />

        <div className="rm-card-grid rm-card-grid--three">
          {principles.map((principle) => {
            const Icon = principle.icon
            return (
              <article className="rm-card" key={principle.title}>
                <span className="rm-icon-tile" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{principle.title}</h3>
                <p>{principle.body}</p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
