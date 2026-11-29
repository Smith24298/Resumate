import { useEffect, useState } from 'react'
import {
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ScanText,
  Sun,
  UserRound,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/authContext'
import { Button } from '../ui/Button'
import { Logo } from '../ui/Logo'
import './layout.css'

const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/resumes', label: 'Resumes', icon: FileText, end: false },
  { to: '/analysis', label: 'Job analysis', icon: ScanText, end: false },
  { to: '/profile', label: 'Profile', icon: UserRound, end: false },
]

function initialTheme(): boolean {
  try {
    const stored = window.localStorage.getItem('resumate-theme')
    if (stored === 'dark' || stored === 'light') return stored === 'dark'
  } catch {
    // Storage can be disabled; fall back to the system preference.
  }
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function AppShell() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [darkMode, setDarkMode] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    try {
      window.localStorage.setItem('resumate-theme', darkMode ? 'dark' : 'light')
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }
  }, [darkMode])

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign out.'
      navigate('/login', {
        replace: true,
        state: { logoutError: message },
      })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="app-shell">
      <button
        type="button"
        className={`app-shell__overlay${menuOpen ? ' is-open' : ''}`}
        aria-label="Close navigation"
        tabIndex={menuOpen ? 0 : -1}
        onClick={() => setMenuOpen(false)}
      />

      <aside
        id="app-navigation"
        className={`app-shell__sidebar${menuOpen ? ' is-open' : ''}`}
      >
        <div className="app-shell__sidebar-head">
          <NavLink to="/" onClick={() => setMenuOpen(false)}>
            <Logo />
          </NavLink>
          <Button
            variant="ghost"
            size="sm"
            className="app-shell__menu-button"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </Button>
        </div>

        <nav className="app-nav" aria-label="Primary">
          <p className="app-nav__label">Workspace</p>
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="app-nav__link"
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={18} aria-hidden="true" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>
      </aside>

      <div className="app-shell__main">
        <header className="app-shell__topbar">
          <Button
            variant="ghost"
            size="sm"
            className="app-shell__menu-button"
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            aria-controls="app-navigation"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </Button>

          <div className="app-shell__topbar-right">
            <div className="app-shell__identity">
              <span className="app-shell__identity-name">
                {user?.full_name ?? 'Account'}
              </span>
              <span className="app-shell__identity-email">{user?.email}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-label={darkMode ? 'Use light theme' : 'Use dark theme'}
              aria-pressed={darkMode}
              onClick={() => setDarkMode((current) => !current)}
            >
              {darkMode ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={signingOut}
              onClick={() => void handleSignOut()}
            >
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </header>

        <main className="app-shell__content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
