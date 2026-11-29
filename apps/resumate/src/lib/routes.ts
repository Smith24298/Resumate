export type AppRoute = 'landing' | 'login' | 'register' | 'session'

export const ROUTES: Record<AppRoute, string> = {
  landing: '#/',
  login: '#/login',
  register: '#/register',
  session: '#/session',
}

export function routeFromHash(hash: string): AppRoute {
  const path = hash.replace(/^#/, '')
  if (path === '/login') return 'login'
  if (path === '/register') return 'register'
  if (path === '/session') return 'session'
  return 'landing'
}

export function isSectionHash(hash: string): boolean {
  const id = hash.replace(/^#/, '')
  return id.length > 0 && !id.startsWith('/')
}
