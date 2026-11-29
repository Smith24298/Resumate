import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/authContext'
import { Brand } from './Brand'
import { ThemeToggle } from './ThemeToggle'

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Who It’s For', href: '#who-its-for' },
]

export function Navbar() {
  const { status, signOut } = useAuth()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) setMobileOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  async function handleSignOut() {
    setMobileOpen(false)
    try {
      await signOut()
      navigate('/')
    } catch {
      navigate('/login', {
        replace: true,
        state: { logoutError: 'Unable to sign out. Please try again.' },
      })
    }
  }

  const isAuthenticated = status === 'authenticated'

  return (
    <>
      <div className="rm-nav-wrap">
        <nav className="rm-nav" aria-label="Primary" data-scrolled={scrolled}>
          <div className="rm-nav__links">
            {NAV_LINKS.map((link) => (
              <a className="rm-nav__link" href={link.href} key={link.href}>
                {link.label}
              </a>
            ))}
          </div>

          <Brand />

          <div className="rm-nav__actions">
            {isAuthenticated ? (
              <>
                <Link className="rm-nav__link" to="/session">
                  Session
                </Link>
                <button
                  className="rm-nav__link"
                  type="button"
                  onClick={() => void handleSignOut()}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="rm-nav__link" to="/login">
                  Sign in
                </Link>
                <Link className="rm-button rm-button--primary" to="/register">
                  Get started
                </Link>
              </>
            )}
            <ThemeToggle />
          </div>

          <button
            className="rm-nav__toggle"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </nav>
      </div>

      {mobileOpen ? (
        <div className="rm-mobile-menu">
          {NAV_LINKS.map((link) => (
            <a
              className="rm-mobile-menu__link"
              href={link.href}
              key={link.href}
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="rm-mobile-menu__divider" />
          <div className="rm-mobile-menu__actions">
            {isAuthenticated ? (
              <>
                <Link
                  className="rm-button rm-button--secondary"
                  to="/session"
                  onClick={() => setMobileOpen(false)}
                >
                  Session
                </Link>
                <button
                  className="rm-button rm-button--primary"
                  type="button"
                  onClick={() => void handleSignOut()}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  className="rm-button rm-button--secondary"
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  className="rm-button rm-button--primary"
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
          <div className="rm-mobile-menu__divider" />
          <ThemeToggle />
        </div>
      ) : null}
    </>
  )
}
