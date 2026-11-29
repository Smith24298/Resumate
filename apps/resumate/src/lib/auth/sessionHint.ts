const SESSION_HINT_KEY = 'resumate:session-hint'

/**
 * Non-secret hint used only to decide whether a session restore should be
 * attempted on startup. Never store tokens, passwords, or user data here.
 */
export function hasSessionHint(): boolean {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === 'true'
  } catch {
    return false
  }
}

export function setSessionHint(): void {
  try {
    window.localStorage.setItem(SESSION_HINT_KEY, 'true')
  } catch {
    // Storage can be unavailable (private browsing, disabled storage).
  }
}

export function clearSessionHint(): void {
  try {
    window.localStorage.removeItem(SESSION_HINT_KEY)
  } catch {
    // Storage can be unavailable (private browsing, disabled storage).
  }
}
