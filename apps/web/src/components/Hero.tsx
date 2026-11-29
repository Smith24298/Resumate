import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

type PreviewMode = 'resume' | 'letter'

const TITLE_WORDS = [
  'Build',
  'a',
  'professional',
  'resume',
  'that',
  'gets',
  'shortlisted',
  'faster.',
]

const FACTS = [
  { value: 'Phase 1', label: 'Account access is available today' },
  { value: 'Secure', label: 'Sessions stay in HttpOnly cookies' },
  { value: 'Next', label: 'Role-aware resume review' },
]

function ResumeDocument() {
  return (
    <div className="rm-doc__body">
      <div>
        <div className="rm-doc__name">
          ALEX
          <br />
          MORRISON
        </div>
        <div className="rm-doc__role">Senior Product Designer</div>
      </div>
      <div className="rm-doc__contact">
        alex.morrison@email.com
        <br />
        San Francisco, CA
      </div>
      <div className="rm-doc__rule" />
      <div>
        <span className="rm-doc__heading">Profile</span>
        <p className="rm-doc__text">
          Senior designer with 7+ years crafting intuitive digital products for
          B2B and consumer apps.
        </p>
      </div>
      <div>
        <span className="rm-doc__heading">Experience</span>
        <div className="rm-doc__entry">
          <strong>Lead Product Designer — Notion</strong>
          Led redesign of the mobile editor, improving retention by 24%.
        </div>
        <div className="rm-doc__entry">
          <strong>UX Designer — Intercom</strong>
          Rebuilt onboarding flows and reduced time-to-value by 31%.
        </div>
      </div>
      <div>
        <span className="rm-doc__heading">Skills</span>
        <div className="rm-doc__chips">
          {['Figma', 'Prototyping', 'Research', 'Design Systems'].map((skill) => (
            <span key={skill}>{skill}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

function LetterDocument() {
  return (
    <div className="rm-doc__body">
      <div>
        <div className="rm-doc__name">
          ALEX
          <br />
          MORRISON
        </div>
        <div className="rm-doc__role">Senior Product Designer</div>
      </div>
      <div className="rm-doc__contact">alex.morrison@email.com</div>
      <div className="rm-doc__rule" />
      <span className="rm-doc__heading">Cover letter</span>
      <p className="rm-doc__text">Dear Hiring Manager,</p>
      <p className="rm-doc__text">
        I am excited to apply for the Senior Product Designer role. Your focus
        on helping teams ship faster aligns with the work I have championed
        throughout my career.
      </p>
      <p className="rm-doc__text">
        Over the past seven years I have led design for complex, high-scale
        products and built systems that help teams move with confidence.
      </p>
      <p className="rm-doc__text">Thank you for your time.</p>
      <p className="rm-doc__text">
        <strong>Alex Morrison</strong>
      </p>
    </div>
  )
}

export function Hero() {
  const [activePreview, setActivePreview] = useState<PreviewMode>('resume')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 120)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <section className="rm-hero" id="hero-section">
      <div className="rm-glow-hero" style={{ top: '-10%', right: '-10%' }} />
      <div className="rm-hero__dots" aria-hidden="true" />

      <div className="rm-hero__inner">
        <div className="rm-hero__grid">
          <div>
            <p className="rm-eyebrow">Resume Builder For Serious Job Seekers</p>
            <h1>
              {TITLE_WORDS.map((word, index) => (
                <span
                  key={`${word}-${index}`}
                  style={{
                    opacity: mounted ? 1 : 0,
                    transform: mounted ? 'translateY(0)' : 'translateY(16px)',
                    transitionDelay: `${index * 45}ms`,
                  }}
                >
                  {word}
                </span>
              ))}
            </h1>
            <p className="rm-hero__lead">
              Create a clean, recruiter-friendly resume and tailor it to the job
              you want. Account access is available first.
            </p>

            <div className="rm-hero__actions">
              <Link className="rm-button rm-button--primary rm-button--lg" to="/register">
                Create account
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a className="rm-button rm-button--secondary rm-button--lg" href="#how-it-works">
                See How It Works
              </a>
            </div>

            <p className="rm-hero__note">
              <ShieldCheck size={16} aria-hidden="true" />
              Secure account creation and sign-in are available today.
            </p>

            <div className="rm-hero__facts">
              {FACTS.map((fact) => (
                <div key={fact.value}>
                  <div className="rm-hero__fact-value">{fact.value}</div>
                  <div className="rm-hero__fact-label">{fact.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="rm-preview">
              <span className="rm-preview__badge">Concept preview</span>
              <div className="rm-preview__layer rm-preview__layer--back" aria-hidden="true" />
              <div className="rm-preview__layer rm-preview__layer--middle" aria-hidden="true" />

              <div className="rm-preview__tabs" role="group" aria-label="Document preview">
                <button
                  className="rm-preview__tab"
                  type="button"
                  aria-pressed={activePreview === 'resume'}
                  onClick={() => setActivePreview('resume')}
                >
                  Resume
                </button>
                <button
                  className="rm-preview__tab"
                  type="button"
                  aria-pressed={activePreview === 'letter'}
                  onClick={() => setActivePreview('letter')}
                >
                  Cover letter
                </button>
              </div>

              <div
                className="rm-doc rm-doc--resume"
                data-active={activePreview === 'resume'}
                aria-hidden={activePreview !== 'resume'}
              >
                <ResumeDocument />
              </div>
              <div
                className="rm-doc rm-doc--letter"
                data-active={activePreview === 'letter'}
                aria-hidden={activePreview !== 'letter'}
              >
                <LetterDocument />
              </div>
              <span className="rm-preview__note">Illustrative concept — not available yet</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
