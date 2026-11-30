/** Current path-based routes. The hash constants below are kept for legacy pages. */
export const PATHS = {
  dashboard: '/',
  resume: (id: string) => `/resume/${encodeURIComponent(id)}`,
} as const

export type AppRoute = 'landing' | 'login' | 'register' | 'session' | 'editor'

export const ROUTES: Record<AppRoute, string> = {
  landing: '#/',
  login: '#/login',
  register: '#/register',
  session: '#/session',
  editor: '#/editor',
}

export function routeFromHash(hash: string): AppRoute {
  const path = hash.replace(/^#/, '')
  if (path === '/login') return 'login'
  if (path === '/register') return 'register'
  if (path === '/session') return 'session'
  if (path === '/editor' || path.startsWith('/editor/')) return 'editor'
  return 'landing'
}

export function isSectionHash(hash: string): boolean {
  const id = hash.replace(/^#/, '')
  return id.length > 0 && !id.startsWith('/')
}
