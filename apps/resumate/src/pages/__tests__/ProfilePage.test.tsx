import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { AuthContext, type AuthContextValue } from '../../context/authContext'
import { ThemeProvider } from '../../context/ThemeProvider'
import { usersApi } from '../../lib/users/api'
import { ProfilePage } from '../ProfilePage'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.com',
  full_name: 'Ada Lovelace',
}

function authValue(
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    status: 'authenticated',
    user,
    notice: null,
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(async () => null),
    endLocalSession: vi.fn(),
    refreshSession: vi.fn(async () => true),
    restoreSession: vi.fn(async () => true),
    showNotice: vi.fn(),
    clearNotice: vi.fn(),
    ...overrides,
  } as AuthContextValue
}

function renderProfile(auth: AuthContextValue) {
  const router = createMemoryRouter(
    [
      { path: '/profile', element: <ProfilePage /> },
      { path: '/login', element: <div>Login route</div> },
      { path: '/dashboard', element: <div>Dashboard route</div> },
    ],
    { initialEntries: ['/profile'] },
  )

  render(
    <AuthContext.Provider value={auth}>
      <ThemeProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </ThemeProvider>
    </AuthContext.Provider>,
  )

  return router
}

beforeEach(() => {
  vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ theme: 'system' })
})

describe('ProfilePage', () => {
  it('saves an edited full name through the profile endpoint', async () => {
    const update = vi
      .spyOn(usersApi, 'updateProfile')
      .mockResolvedValue({ ...user, full_name: 'Ada Byron' })
    const auth = authValue()

    renderProfile(auth)

    expect(
      await screen.findByRole('heading', { name: 'Your profile' }),
    ).toBeInTheDocument()

    const name = screen.getByLabelText('Full name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Ada Byron')
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith({ full_name: 'Ada Byron' }))
    expect(auth.refreshSession).toHaveBeenCalled()
  })

  it('keeps the email read-only', () => {
    const auth = authValue()
    renderProfile(auth)

    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    expect(screen.getByText(user.email)).toBeInTheDocument()
  })

  it('rejects a mismatched confirmation before calling the API', async () => {
    const change = vi.spyOn(usersApi, 'changePassword')
    const auth = authValue()

    renderProfile(auth)

    await userEvent.type(screen.getByLabelText('Current password'), 'OldPassw0rd!')
    await userEvent.type(screen.getByLabelText('New password'), 'NewPassw0rd!')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'Different1!')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'New password and confirmation do not match.',
    )
    expect(change).not.toHaveBeenCalled()
  })

  it('changes the password, ends the local session, and requires sign-in', async () => {
    const change = vi.spyOn(usersApi, 'changePassword').mockResolvedValue({
      message: 'Password changed. Sign in again with your new password.',
      reauthentication_required: true,
    })
    const auth = authValue()

    const router = renderProfile(auth)

    await userEvent.type(screen.getByLabelText('Current password'), 'OldPassw0rd!')
    await userEvent.type(screen.getByLabelText('New password'), 'NewPassw0rd!')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'NewPassw0rd!')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))

    await waitFor(() =>
      expect(change).toHaveBeenCalledWith({
        current_password: 'OldPassw0rd!',
        new_password: 'NewPassw0rd!',
      }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(auth.endLocalSession).toHaveBeenCalled()
  })
})
