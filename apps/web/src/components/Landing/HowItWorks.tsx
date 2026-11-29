import { LogIn, ShieldCheck, UserPlus } from 'lucide-react'

const steps = [
  {
    number: 1,
    icon: UserPlus,
    title: 'Create an account',
    hint: 'Use your name, email, and a strong password.',
  },
  {
    number: 2,
    icon: LogIn,
    title: 'Sign in',
    hint: 'Return with the same email and password.',
  },
  {
    number: 3,
    icon: ShieldCheck,
    title: 'Session check',
    hint: 'Confirm your account on a temporary page.',
  },
]

export function HowItWorks() {
  return (
    <section className="rm-section rm-section--muted" id="how-it-works">
      <div className="rm-container">
        <div className="rm-section-head">
          <p className="rm-eyebrow">How It Works</p>
          <h2>Phase 1 is intentionally simple</h2>
          <p>
            Create an account, sign in, and confirm your session. Resume tools
            come later.
          </p>
        </div>

        <div className="rm-steps">
          <div className="rm-steps__line" aria-hidden="true" />
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div className="rm-step" key={step.number}>
                <span className="rm-step__icon" aria-hidden="true">
                  <Icon size={22} />
                  <span className="rm-step__number">{step.number}</span>
                </span>
                <h3>{step.title}</h3>
                <p>{step.hint}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
