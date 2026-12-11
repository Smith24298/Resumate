import type { ThemePreference } from '../users/types'

export const THEME_CACHE_KEY = 'resumate:theme'

export type ResolvedTheme = 'light' | 'dark'

/**
 * A non-sensitive cache used only to paint the correct colours before the app
 * boots. The backend preference remains authoritative once the session loads.
 */
export function loadCachedTheme(): ThemePreference | null {
  try {
    const value = window.localStorage.getItem(THEME_CACHE_KEY)
    return value === 'light' || value === 'dark' || value === 'system' ? value : null
  } catch {
    return null
  }
}

export function saveCachedTheme(theme: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_CACHE_KEY, theme)
  } catch {
    // Storage can be unavailable; the API preference still applies in-session.
  }
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === 'dark') return 'dark'
  if (preference === 'light') return 'light'
  return prefersDark ? 'dark' : 'light'
}

export function applyResolvedTheme(theme: ResolvedTheme): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
}
