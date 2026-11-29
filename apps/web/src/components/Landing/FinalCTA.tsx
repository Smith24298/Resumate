import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export function FinalCTA() {
  return (
    <section className="rm-section rm-final rm-section--canvas">
      <div className="rm-container">
        <p className="rm-final__badge">Phase 1 is ready</p>
        <h2>
          <span>Start with secure access.</span>
          <span>The resume tools come next.</span>
        </h2>
        <p>
          Create your account and sign in. The product will grow from there.
        </p>
        <Link className="rm-button rm-button--primary rm-button--lg" to="/register">
          Create account
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <p className="rm-final__note">
          Account access only · Resume tools are planned, not available yet
        </p>
      </div>
    </section>
  )
}
