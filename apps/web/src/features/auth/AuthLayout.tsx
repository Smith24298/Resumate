import { Check, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

import { Card } from '../../components/ui/Card'
import { Logo } from '../../components/ui/Logo'
import './auth.css'

const points = [
  'Keep every version of your resume in one secure workspace.',
  'Tailor documents to real job descriptions.',
  'Track what changed before you send an application.',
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
            A clearer path from experience to interview.
          </h2>
          <p className="auth-layout__description">
            Resumate keeps your resume work focused, organized, and ready for
            the next application.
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
