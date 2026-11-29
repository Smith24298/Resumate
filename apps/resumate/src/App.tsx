import { useEffect } from 'react'
import { AuthProvider } from './context/AuthProvider'
import { useHashRoute } from './hooks/useHashRoute'
import { isSectionHash } from './lib/routes'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { SessionPage } from './pages/SessionPage'

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}

function AppRoutes() {
  const { route, hash } = useHashRoute()

  useEffect(() => {
    if (hash.startsWith('#/')) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }

    if (route === 'landing' && isSectionHash(hash)) {
      const targetId = hash.slice(1)
      window.requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView()
      })
    }
  }, [route, hash])

  if (route === 'login') return <LoginPage />
  if (route === 'register') return <RegisterPage />
  if (route === 'session') return <SessionPage />
  return <LandingPage />
}
