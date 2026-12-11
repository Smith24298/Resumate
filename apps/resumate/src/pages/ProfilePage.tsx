// Protected account page: editable profile name, appearance preference, and
// direct password change. All writes go through the backend; no token ever
// reaches this component.
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut } from 'lucide-react'
import { BrandMark } from '../components/BrandMark'
import { AuthNoticeBanner } from '../components/auth/AuthNoticeBanner'
import { ProtectedRoute } from '../components/auth/ProtectedRoute'
import { ThemeToggle } from '../components/account/ThemeToggle'
import { useToast } from '../components/ui/toastContext'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../lib/apiClient'
import { PATHS } from '../lib/routes'
import { usersApi } from '../lib/users/api'
import { cn } from '../lib/cn'

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-md bg-pure-white border border-border-hairline text-main-text font-body text-body-md placeholder:text-secondary-text/60 focus:border-primary-teal focus:ring-2 focus:ring-primary-teal/20 focus:outline-none transition-colors disabled:opacity-70'

const CARD_CLASS =
  'bg-pure-white border border-border-hairline rounded-lg shadow-paper p-gutter-lg flex flex-col gap-gutter-md'

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-md bg-primary-teal px-4 py-2.5 font-body text-label-lg text-on-primary-teal transition-colors hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'

const SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-md border border-border-hairline bg-pure-white px-4 py-2.5 font-body text-label-lg text-main-text transition-colors hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-60'

function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.'
  }
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter.'
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter.'
  if (!/[0-9]/.test(password)) return 'Password must contain a digit.'
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must contain a special character.'
  }
  return null
}

export function ProfilePage() {
  useEffect(() => {
    document.title = 'Account — Resumate'
  }, [])

  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  )
}

function ProfileContent() {
  const { user, logout, endLocalSession, refreshSession } = useAuth()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [profileError, setProfileError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)

  const [signingOut, setSigningOut] = useState(false)

  if (!user) return null

  const trimmedName = fullName.trim()
  const profileChanged = trimmedName !== user.full_name

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (savingProfile) return

    if (trimmedName.length < 2) {
      setProfileError('Full name must be at least 2 characters.')
      return
    }

    setSavingProfile(true)
    setProfileError(null)
    try {
      const updated = await usersApi.updateProfile({ full_name: trimmedName })
      await refreshSession()
      showToast({ message: `Profile updated for ${updated.full_name}.` })
    } catch (cause) {
      setProfileError(
        cause instanceof ApiError
          ? cause.message
          : 'Could not update your profile. Please try again.',
      )
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (changingPassword) return

    const problem = passwordProblem(newPassword)
    if (problem) {
      setPasswordError(problem)
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from the current password.')
      return
    }

    setChangingPassword(true)
    setPasswordError(null)
    try {
      const result = await usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      endLocalSession({ message: result.message, tone: 'success' })
      navigate(PATHS.login, { replace: true })
    } catch (cause) {
      setPasswordError(
        cause instanceof ApiError
          ? cause.message
          : 'Could not change your password. Please try again.',
      )
    } finally {
      setChangingPassword(false)
    }
  }

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    await logout()
    setSigningOut(false)
    navigate(PATHS.login, { replace: true })
  }

  return (
    <div className="min-h-screen bg-warm-off-white">
      <header className="border-b border-border-hairline bg-pure-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-gutter-md px-4 sm:px-6">
          <Link
            to={PATHS.dashboard}
            className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <BrandMark size={26} />
            <span className="font-headline text-title-md font-bold tracking-tight text-deep-evergreen">
              resumate
            </span>
          </Link>
          <Link
            to={PATHS.dashboard}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-text hover:text-deep-evergreen focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-gutter-lg px-4 py-8 sm:px-6 sm:py-10">
        <AuthNoticeBanner />

        <div className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div>
            <span className="font-mono text-mono-sm uppercase tracking-wider text-primary-teal">
              Account
            </span>
            <h1 className="mt-1 font-headline text-headline-lg-mobile text-deep-evergreen md:text-headline-lg">
              Your profile
            </h1>
            <p className="mt-1 font-body text-body-md text-secondary-text">
              Signed in as {user.email}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className={SECONDARY_BUTTON}
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>

        <section aria-labelledby="profile-details-title" className={CARD_CLASS}>
          <div>
            <h2
              id="profile-details-title"
              className="font-headline text-headline-sm text-deep-evergreen"
            >
              Profile details
            </h2>
            <p className="mt-1 font-body text-body-sm text-secondary-text">
              Email addresses are managed by your account and cannot be changed
              here.
            </p>
          </div>

          {profileError && (
            <p
              role="alert"
              className="rounded-md border border-amber-accent/40 bg-amber-container px-gutter-md py-2.5 font-body text-body-sm text-on-amber-container"
            >
              {profileError}
            </p>
          )}

          <form onSubmit={handleProfileSubmit} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-full-name"
                className="font-body text-label-md text-deep-evergreen"
              >
                Full name
              </label>
              <input
                id="profile-full-name"
                name="full_name"
                type="text"
                autoComplete="name"
                value={fullName}
                maxLength={100}
                disabled={savingProfile}
                onChange={(event) => {
                  setFullName(event.target.value)
                  if (profileError) setProfileError(null)
                }}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-deep-evergreen">Email</span>
              <p className="rounded-md border border-border-hairline bg-warm-off-white px-3.5 py-2.5 font-body text-body-md text-secondary-text">
                {user.email}
              </p>
            </div>

            <div>
              <button
                type="submit"
                disabled={savingProfile || !profileChanged}
                className={PRIMARY_BUTTON}
              >
                {savingProfile ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="appearance-title" className={CARD_CLASS}>
          <div>
            <h2
              id="appearance-title"
              className="font-headline text-headline-sm text-deep-evergreen"
            >
              Appearance
            </h2>
            <p className="mt-1 font-body text-body-sm text-secondary-text">
              Choose a theme. “System” follows your operating-system setting.
            </p>
          </div>
          <ThemeToggle />
        </section>

        <section aria-labelledby="password-title" className={CARD_CLASS}>
          <div>
            <h2
              id="password-title"
              className="font-headline text-headline-sm text-deep-evergreen"
            >
              Change password
            </h2>
            <p className="mt-1 font-body text-body-sm text-secondary-text">
              Changing your password signs you out everywhere and requires you to
              sign in again.
            </p>
          </div>

          {passwordError && (
            <p
              role="alert"
              className="rounded-md border border-amber-accent/40 bg-amber-container px-gutter-md py-2.5 font-body text-body-sm text-on-amber-container"
            >
              {passwordError}
            </p>
          )}

          <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-gutter-md">
            <PasswordField
              id="current-password"
              label="Current password"
              autoComplete="current-password"
              value={currentPassword}
              disabled={changingPassword}
              onChange={setCurrentPassword}
            />
            <PasswordField
              id="new-password"
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              disabled={changingPassword}
              onChange={setNewPassword}
            />
            <PasswordField
              id="confirm-new-password"
              label="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              disabled={changingPassword}
              onChange={setConfirmPassword}
            />

            <div>
              <button
                type="submit"
                disabled={
                  changingPassword ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                className={PRIMARY_BUTTON}
              >
                {changingPassword ? 'Changing password…' : 'Change password'}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  )
}

function PasswordField({
  id,
  label,
  autoComplete,
  value,
  disabled,
  onChange,
}: {
  id: string
  label: string
  autoComplete: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-body text-label-md text-deep-evergreen">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type="password"
        autoComplete={autoComplete}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={cn(INPUT_CLASS)}
      />
    </div>
  )
}
