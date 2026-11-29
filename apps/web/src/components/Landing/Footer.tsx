import { Link } from 'react-router-dom'

import { Brand } from '../Brand'

const links = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Who It’s For', href: '#who-its-for' },
]

export function Footer() {
  return (
    <footer className="rm-footer">
      <div className="rm-footer__inner">
        <Brand />

        <nav className="rm-footer__links" aria-label="Footer">
          {links.map((link) => (
            <a href={link.href} key={link.href}>
              {link.label}
            </a>
          ))}
          <Link to="/login">Sign in</Link>
        </nav>
      </div>

      <p className="rm-footer__copy">
        © 2026 Resumate. Phase 1: account access. Resume tools are planned for
        later phases.
      </p>
    </footer>
  )
}
