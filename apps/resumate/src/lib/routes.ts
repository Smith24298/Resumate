/** Browser-router paths used by the app. */
export const PATHS = {
  landing: '/',
  dashboard: '/dashboard',
  login: '/login',
  register: '/register',
  session: '/session',
  profile: '/profile',
  resume: (id: string) => `/resume/${encodeURIComponent(id)}`,
  resumeImportReview: (importId: string) => `/resumes/imports/${encodeURIComponent(importId)}/review`,
  resumeVersionHistory: (id: string) => `/resume/${encodeURIComponent(id)}/versions`,
  resumeShares: (id: string) => `/resume/${encodeURIComponent(id)}/shares`,
  publicShare: (token: string) => `/share/${encodeURIComponent(token)}`,
} as const

/** Backwards-compatible aliases for older auth components. */
export const ROUTES = {
  landing: PATHS.landing,
  dashboard: PATHS.dashboard,
  login: PATHS.login,
  register: PATHS.register,
  session: PATHS.session,
  profile: PATHS.profile,
  editor: PATHS.dashboard,
} as const

export type AppRoute = keyof typeof ROUTES

export function routeFromHash(hash: string): AppRoute {
  const path = hash.replace(/^#/, '')
  if (path === PATHS.login) return 'login'
  if (path === PATHS.register) return 'register'
  if (path === PATHS.session) return 'session'
  if (path === PATHS.profile) return 'profile'
  if (path === PATHS.dashboard) return 'editor'
  if (path === '/editor' || path.startsWith('/editor/')) return 'editor'
  return 'landing'
}

export function isSectionHash(hash: string): boolean {
  const id = hash.replace(/^#/, '')
  return id.length > 0 && !id.startsWith('/')
}
