import { createContext } from 'react'
import type { ThemePreference } from '../lib/users/types'
import type { ResolvedTheme } from '../lib/theme/storage'

export type ThemeContextValue = {
  preference: ThemePreference
  resolved: ResolvedTheme
  isSaving: boolean
  error: string | null
  setPreference: (theme: ThemePreference) => Promise<void>
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
