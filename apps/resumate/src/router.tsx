// The landing page is public. Dashboard, editor, profile, and session are
// session-protected; /login and /register redirect authenticated users away.
import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { PATHS } from './lib/routes'
import { DashboardPage } from './pages/DashboardPage'
import { EditorPage } from './pages/EditorPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProfilePage } from './pages/ProfilePage'
import { RegisterPage } from './pages/RegisterPage'
import { ResumeImportReviewPage } from './pages/ResumeImportReviewPage'
import { SessionPage } from './pages/SessionPage'
import { VersionHistoryPage } from './components/version-history/VersionHistoryPage'

export const routes: RouteObject[] = [
  { path: PATHS.landing, element: <LandingPage /> },
  {
    path: PATHS.dashboard,
    element: (
      <ProtectedRoute>
        <DashboardPage />
      </ProtectedRoute>
    ),
  },
  { path: PATHS.login, element: <LoginPage /> },
  { path: PATHS.register, element: <RegisterPage /> },
  { path: PATHS.profile, element: <ProfilePage /> },
  { path: PATHS.session, element: <SessionPage /> },
  {
    path: '/resumes/imports/:importId/review',
    element: (
      <ProtectedRoute>
        <ResumeImportReviewPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/resume/:id',
    element: (
      <ProtectedRoute>
        <EditorPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/resume/:id/versions',
    element: (
      <ProtectedRoute>
        <VersionHistoryPage />
      </ProtectedRoute>
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
