import { ArrowRight, Check, FileText, History, Lock, ScanText } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Logo } from '../../components/ui/Logo'
import './landing.css'

const features = [
  {
    icon: FileText,
    title: 'Draft with structure',
    description:
      'Keep the core story of your experience in one place, with sections that make sense to both people and parsing systems.',
  },
  {
    icon: ScanText,
    title: 'Review against the role',
    description:
      'Planned for later phases: read the language of a job description beside the evidence already in your resume.',
  },
  {
    icon: History,
    title: 'Keep decisions visible',
    description:
      'Planned for later phases: understand what changed between versions before you send an application.',
  },
] as const

const steps = [
  {
    number: '01',
    title: 'Create your account',
    description: 'Register with your name, email, and a strong password.',
    state: 'Available now',
  },
  {
    number: '02',
    title: 'Sign in securely',
    description: 'Your session is managed by the backend in HttpOnly cookies.',
    state: 'Available now',
  },
  {
    number: '03',
    title: 'Bring the role into view',
    description: 'A focused review workspace is planned for a later phase.',
    state: 'Planned',
  },
] as const

interface ProductPreviewProps {
  compact?: boolean
}

function ProductPreview({ compact = false }: ProductPreviewProps) {
  return (
    <figure className={`product-preview${compact ? ' product-preview--compact' : ''}`}>
      <div className="product-preview__frame" aria-hidden="true">
        <div className="product-preview__toolbar">
          <span className="product-preview__dots">
            <span />
            <span />
            <span />
          </span>
          <span className="product-preview__toolbar-label">
            Resumate · workspace preview
          </span>
          <span className="product-preview__toolbar-note">Concept</span>
        </div>

        <div className="product-preview__layout">
          <aside className="product-preview__sidebar">
            <span className="product-preview__sidebar-label">Workspace</span>
            <span className="product-preview__nav-item is-active">Overview</span>
            <span className="product-preview__nav-item">Resume</span>
            <span className="product-preview__nav-item">Role review</span>
            <span className="product-preview__nav-item">Versions</span>
          </aside>

          <div className="product-preview__content">
            <div className="product-preview__content-head">
              <span className="product-preview__overline">Current document</span>
              <strong>Platform Engineer Resume</strong>
            </div>

            <div className="product-preview__columns">
              <div className="product-preview__panel">
                <span className="product-preview__panel-title">Role language</span>
                <div className="product-preview__chips">
                  <span>Python</span>
                  <span>REST APIs</span>
                  <span>PostgreSQL</span>
                </div>
                <span className="product-preview__line" />
                <span className="product-preview__line product-preview__line--short" />
                <span className="product-preview__line product-preview__line--medium" />
              </div>

              <div className="product-preview__panel">
                <span className="product-preview__panel-title">Evidence map</span>
                <div className="product-preview__evidence">
                  <span className="product-preview__evidence-row is-supported">
                    <Check size={13} /> Supported
                  </span>
                  <span className="product-preview__evidence-row">
                    <span className="product-preview__marker" /> Needs detail
                  </span>
                  <span className="product-preview__evidence-row">
                    <span className="product-preview__marker" /> Not present
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption>
        Interface preview — illustrative only. The workspace is not part of Phase 1.
      </figcaption>
    </figure>
  )
}

export function LandingPage() {
  return (
    <div className="landing">
      <a className="landing-skip" href="#main-content">
        Skip to content
      </a>

      <header className="landing-header">
        <div className="landing-container landing-header__inner">
          <Link className="landing-brand" to="/" aria-label="Resumate home">
            <Logo />
          </Link>

          <nav className="landing-nav" aria-label="Primary">
            <Link className="landing-nav__link" to="/login">
              Log in
            </Link>
            <Link className="ui-button ui-button--primary ui-button--sm" to="/register">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="landing-hero">
          <div className="landing-container landing-hero__inner">
            <div className="landing-hero__copy">
              <p className="landing-eyebrow">Resume work, with the job in view</p>
              <h1>Build the resume this role actually calls for.</h1>
              <p className="landing-hero__lead">
                Resumate is being built as a focused workspace for tailoring
                your experience to a real job description — with clear reasons
                behind every change.
              </p>
              <div className="landing-hero__actions">
                <Link className="ui-button ui-button--primary ui-button--lg" to="/register">
                  Create your account
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link className="ui-button ui-button--secondary ui-button--lg" to="/login">
                  Sign in
                </Link>
              </div>
              <p className="landing-hero__note">
                <Lock size={14} aria-hidden="true" />
                Phase 1 includes secure account creation and sign-in.
              </p>
            </div>

            <div className="landing-hero__visual">
              <ProductPreview compact />
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-container">
            <div className="landing-section-head">
              <p className="landing-eyebrow">Product direction</p>
              <h2>A calmer way to prepare an application.</h2>
              <p>
                The full product is being developed in phases. These are the
                problems Resumate is designed to solve; account access is what
                is available today.
              </p>
            </div>

            <div className="landing-feature-grid">
              {features.map((feature) => {
                const Icon = feature.icon
                return (
                  <article className="landing-feature" key={feature.title}>
                    <span className="landing-feature__icon">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section--muted" id="how-it-works">
          <div className="landing-container">
            <div className="landing-section-head">
              <p className="landing-eyebrow">How it works</p>
              <h2>Start with the account. The rest comes later.</h2>
            </div>

            <ol className="landing-steps">
              {steps.map((step) => (
                <li className="landing-step" key={step.number}>
                  <span className="landing-step__number">{step.number}</span>
                  <span className={`landing-step__state${step.state === 'Planned' ? ' is-planned' : ''}`}>
                    {step.state}
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-section landing-preview-section" id="preview">
          <div className="landing-container landing-preview-section__inner">
            <div className="landing-preview-section__copy">
              <p className="landing-eyebrow">A clearer review surface</p>
              <h2>See the role, the resume, and the gaps side by side.</h2>
              <p>
                The planned workspace keeps role language and supporting
                evidence next to the document, so suggestions stay tied to
                information you actually provided.
              </p>
              <ul className="landing-checklist">
                <li>
                  <Check size={16} aria-hidden="true" /> Role terms stay visible
                </li>
                <li>
                  <Check size={16} aria-hidden="true" /> Evidence is explicit
                </li>
                <li>
                  <Check size={16} aria-hidden="true" /> Nothing changes without you
                </li>
              </ul>
              <Link className="ui-button ui-button--primary" to="/register">
                Start with an account
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <ProductPreview />
          </div>
        </section>

        <section className="landing-final">
          <div className="landing-container">
            <div className="landing-final__card">
              <p className="landing-eyebrow">Ready when you are</p>
              <h2>Create your account today.</h2>
              <p>
                Set up secure access now. We will define the next phase of the
                product together after this release.
              </p>
              <Link className="ui-button ui-button--primary ui-button--lg" to="/register">
                Get started
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <div className="landing-footer__brand">
            <Logo />
            <p>Resume work, made intentional.</p>
          </div>
          <nav className="landing-footer__nav" aria-label="Footer">
            <Link to="/">Home</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </nav>
          <p className="landing-footer__note">
            Phase 1: landing page, login, registration, and session management.
          </p>
        </div>
      </footer>
    </div>
  )
}
