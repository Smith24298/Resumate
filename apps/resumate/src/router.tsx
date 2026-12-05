// The landing page is public. Dashboard and editor are session-protected;
// auth pages and the temporary /session check stay outside ProtectedRoute.
import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { PATHS } from './lib/routes'
import { DashboardPage } from './pages/DashboardPage'
import { EditorPage } from './pages/EditorPage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RegisterPage } from './pages/RegisterPage'
import { SessionPage } from './pages/SessionPage'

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
  { path: PATHS.session, element: <SessionPage /> },
  {
    path: '/resume/:id',
    element: (
      <ProtectedRoute>
        <EditorPage />
      </ProtectedRoute>
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
