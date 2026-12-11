// Applies the persisted appearance preference globally and keeps the system
// setting in sync. The backend preference is authoritative for signed-in users;
// a localStorage cache only prevents a flash of the wrong theme before boot.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../hooks/useAuth'
import { usersApi } from '../lib/users/api'
import type { ThemePreference } from '../lib/users/types'
import {
  applyResolvedTheme,
  loadCachedTheme,
  resolveTheme,
  saveCachedTheme,
} from '../lib/theme/storage'
import {
  ThemeContext,
  type ThemeContextValue,
} from './themeContext'

function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const [preference, setPreferenceState] = useState<ThemePreference>(
    () => loadCachedTheme() ?? 'system',
  )
  const [prefersDark, setPrefersDark] = useState<boolean>(systemPrefersDark)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const resolved = resolveTheme(preference, prefersDark)

  useEffect(() => {
    applyResolvedTheme(resolved)
  }, [resolved])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches)

    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (status !== 'authenticated' || !user) return

    let cancelled = false
    void usersApi
      .getPreferences()
      .then((preferences) => {
        if (cancelled) return
        setPreferenceState(preferences.theme)
        saveCachedTheme(preferences.theme)
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load your saved appearance preference.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [status, user])

  const setPreference = useCallback(
    async (theme: ThemePreference) => {
      const previous = preference
      setPreferenceState(theme)
      saveCachedTheme(theme)
      setError(null)

      if (status !== 'authenticated') return

      setIsSaving(true)
      try {
        await usersApi.updatePreferences(theme)
      } catch {
        setPreferenceState(previous)
        saveCachedTheme(previous)
        setError('Could not save your appearance preference.')
      } finally {
        setIsSaving(false)
      }
    },
    [preference, status],
  )

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, resolved, isSaving, error, setPreference }),
    [preference, resolved, isSaving, error, setPreference],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
