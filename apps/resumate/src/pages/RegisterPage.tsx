import { useEffect } from 'react'
import { AuthNoticeBanner } from '../components/auth/AuthNoticeBanner'
import { AuthShell } from '../components/auth/AuthShell'
import { RegisterForm } from '../components/auth/RegisterForm'

export function RegisterPage() {
  useEffect(() => {
    document.title = 'Create account — Resumate'
  }, [])

  return (
    <AuthShell variant="register">
      <AuthNoticeBanner />
      <RegisterForm />
    </AuthShell>
  )
}
