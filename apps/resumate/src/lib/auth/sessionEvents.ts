export const SESSION_EXPIRED_EVENT = 'resumate:session-expired'

/** Notify UI providers that a refresh attempt failed during an API request. */
export function announceSessionExpired(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

export function onSessionExpired(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener(SESSION_EXPIRED_EVENT, listener)
  return () => window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
}
