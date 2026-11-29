import { createBrowserRouter } from 'react-router-dom'

import { LoginPage } from '../features/auth/LoginPage'
import { SessionPage } from '../features/auth/SessionPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { LandingPage } from '../features/landing/LandingPage'
import { NotFoundPage } from './AppStates'
import { ProtectedRoute, PublicOnlyRoute } from './RouteGuards'

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [{ path: '/session', element: <SessionPage /> }],
  },
  { path: '*', element: <NotFoundPage /> },
])
