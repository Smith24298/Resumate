import { ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { Brand } from '../../components/Brand'
import { ThemeToggle } from '../../components/ThemeToggle'
import './auth.css'

const points = [
  'Organize the experience that matters for each application.',
  'Review role language beside your own evidence.',
  'Keep changes deliberate and easy to understand.',
]

interface AuthLayoutProps {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="auth-layout">
      <aside className="auth-layout__aside">
        <div className="auth-layout__aside-inner">
          <Brand />

          <div className="auth-layout__pitch">
            <span className="auth-layout__badge">Phase 1</span>
            <p className="auth-layout__eyebrow">Where this is heading</p>
            <h2 className="auth-layout__title">Prepare with the role in view.</h2>
            <p className="auth-layout__description">
              Resumate begins with account access. The next phases focus on a
              calmer, more evidence-led way to tailor a resume.
            </p>
            <ul className="auth-layout__points">
              {points.map((point) => (
                <li className="auth-layout__point" key={point}>
                  <Check size={16} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="auth-layout__footnote">
            <ShieldCheck size={15} aria-hidden="true" />
            Secure account access is available today.
          </p>
        </div>
      </aside>

      <main className="auth-layout__panel">
        <div className="auth-layout__panel-top">
          <Link className="auth-layout__back" to="/">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
          <ThemeToggle />
        </div>

        <div className="auth-layout__mobile-brand">
          <Brand />
        </div>

        <div className="auth-layout__card auth-card">
          <div className="auth-layout__heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          <p className="auth-layout__footer">{footer}</p>
        </div>
      </main>
    </div>
  )
}
