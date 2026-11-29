import { ArrowLeft, Check, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { Card } from '../../components/ui/Card'
import { Logo } from '../../components/ui/Logo'
import './auth.css'

const points = [
  'Create an account with your name, email, and a strong password.',
  'Stay signed in with secure, HttpOnly cookies.',
  'Restore your session without exposing tokens to browser JavaScript.',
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
        <Logo />
        <div className="auth-layout__pitch">
          <h2 className="auth-layout__title">
            A secure start to everything Resumate becomes.
          </h2>
          <p className="auth-layout__description">
            Phase 1 brings account access together with the existing
            authentication service. Product workspace features come later.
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
          <ShieldCheck size={14} aria-hidden="true" /> Your session stays in
          secure, HttpOnly cookies.
        </p>
      </aside>

      <div className="auth-layout__panel">
        <Link className="auth-layout__back" to="/">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to home
        </Link>
        <Card className="auth-layout__card">
          <div className="auth-layout__heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          <p className="auth-layout__footer">{footer}</p>
        </Card>
      </div>
    </div>
  )
}
