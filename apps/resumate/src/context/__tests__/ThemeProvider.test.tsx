import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../authContext'
import { ThemeProvider } from '../ThemeProvider'
import { useTheme } from '../../hooks/useTheme'
import { usersApi } from '../../lib/users/api'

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

function Probe() {
  const { preference, resolved, setPreference } = useTheme()

  return (
    <div>
      <span data-testid="preference">{preference}</span>
      <span data-testid="resolved">{resolved}</span>
      <button type="button" onClick={() => void setPreference('dark')}>
        Use dark
      </button>
      <button type="button" onClick={() => void setPreference('light')}>
        Use light
      </button>
    </div>
  )
}

type MediaListener = (event: MediaQueryListEvent) => void
let mediaListeners: MediaListener[] = []
let prefersDark = false

function installMatchMedia() {
  mediaListeners = []
  window.matchMedia = ((query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: (_: string, listener: MediaListener) => {
      mediaListeners.push(listener)
    },
    removeEventListener: (_: string, listener: MediaListener) => {
      mediaListeners = mediaListeners.filter((entry) => entry !== listener)
    },
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

function renderTheme(auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  prefersDark = false
  installMatchMedia()
})

describe('ThemeProvider', () => {
  it('loads the persisted preference and applies the resolved theme', async () => {
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ theme: 'dark' })

    renderTheme(authValue())

    await waitFor(() =>
      expect(screen.getByTestId('preference')).toHaveTextContent('dark'),
    )
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('follows system changes while the preference is system', async () => {
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ theme: 'system' })

    renderTheme(authValue())

    await waitFor(() =>
      expect(screen.getByTestId('preference')).toHaveTextContent('system'),
    )
    expect(screen.getByTestId('resolved')).toHaveTextContent('light')

    act(() => {
      prefersDark = true
      mediaListeners.forEach((listener) =>
        listener({ matches: true } as MediaQueryListEvent),
      )
    })

    expect(screen.getByTestId('resolved')).toHaveTextContent('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('persists an explicit preference through the API and caches it', async () => {
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ theme: 'system' })
    const update = vi
      .spyOn(usersApi, 'updatePreferences')
      .mockResolvedValue({ theme: 'dark' })

    renderTheme(authValue())

    await waitFor(() =>
      expect(screen.getByTestId('preference')).toHaveTextContent('system'),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Use dark' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith('dark'))
    expect(screen.getByTestId('preference')).toHaveTextContent('dark')
    expect(window.localStorage.getItem('resumate:theme')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('reverts the optimistic change when persistence fails', async () => {
    vi.spyOn(usersApi, 'getPreferences').mockResolvedValue({ theme: 'light' })
    vi.spyOn(usersApi, 'updatePreferences').mockRejectedValue(
      new Error('offline'),
    )

    renderTheme(authValue())

    await waitFor(() =>
      expect(screen.getByTestId('preference')).toHaveTextContent('light'),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Use dark' }))

    await waitFor(() =>
      expect(screen.getByTestId('preference')).toHaveTextContent('light'),
    )
    expect(window.localStorage.getItem('resumate:theme')).toBe('light')
  })
})
