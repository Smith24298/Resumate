import { useEffect } from 'react'
import { AuthNoticeBanner } from '../components/auth/AuthNoticeBanner'
import { AuthShell } from '../components/auth/AuthShell'
import { LoginForm } from '../components/auth/LoginForm'

export function LoginPage() {
  useEffect(() => {
    document.title = 'Sign in — Resumate'
  }, [])

  return (
    <AuthShell variant="login">
      <AuthNoticeBanner />
      <LoginForm />
    </AuthShell>
  )
}
