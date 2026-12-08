import { render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoginForm } from '../../auth/LoginForm'
import { ProtectedRoute } from '../../auth/ProtectedRoute'
import { AuthContext, type AuthContextValue } from '../../../context/authContext'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'user@example.com',
  full_name: 'Ada Lovelace',
}

function authValue(
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    status: 'unauthenticated',
    user: null,
    notice: null,
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(async () => null),
    endLocalSession: vi.fn(),
    refreshSession: vi.fn(async () => false),
    restoreSession: vi.fn(async () => false),
    showNotice: vi.fn(),
    clearNotice: vi.fn(),
    ...overrides,
  } as AuthContextValue
}

describe('route protection and auth redirects', () => {
  it('redirects unauthenticated visitors from a protected route to login', async () => {
    const auth = authValue()
    const router = createMemoryRouter(
      [
        {
          path: '/protected',
          element: (
            <ProtectedRoute>
              <div>Secret content</div>
            </ProtectedRoute>
          ),
        },
        { path: '/login', element: <div>Login route</div> },
      ],
      { initialEntries: ['/protected'] },
    )

    render(
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    )

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(screen.getByText('Login route')).toBeInTheDocument()
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument()
  })

  it('waits for session restore instead of redirecting while loading', () => {
    const restore = vi.fn(() => new Promise<boolean>(() => undefined))
    const auth = authValue({ status: 'loading', restoreSession: restore })
    const router = createMemoryRouter(
      [
        {
          path: '/protected',
          element: (
            <ProtectedRoute>
              <div>Secret content</div>
            </ProtectedRoute>
          ),
        },
        { path: '/login', element: <div>Login route</div> },
      ],
      { initialEntries: ['/protected'] },
    )

    render(
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Restoring your session')
    expect(router.state.location.pathname).toBe('/protected')
  })

  it('sends already-authenticated users away from the login page', async () => {
    const auth = authValue({ status: 'authenticated', user })
    const router = createMemoryRouter(
      [
        { path: '/login', element: <LoginForm /> },
        { path: '/dashboard', element: <div>Dashboard route</div> },
      ],
      { initialEntries: ['/login'] },
    )

    render(
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    )

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'))
    expect(screen.getByText('Dashboard route')).toBeInTheDocument()
  })
})
