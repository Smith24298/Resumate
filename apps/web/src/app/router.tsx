import { createBrowserRouter } from 'react-router-dom'

import { AppShell } from '../components/layout/AppShell'
import { AnalysisPage } from '../features/analysis/AnalysisPage'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { ProfilePage } from '../features/profile/ProfilePage'
import { ResumeEditorPage } from '../features/resumes/ResumeEditorPage'
import { ResumesPage } from '../features/resumes/ResumesPage'
import { NotFoundPage } from './AppStates'
import { ProtectedRoute, PublicOnlyRoute } from './RouteGuards'

export const router = createBrowserRouter([
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: '/resumes', element: <ResumesPage /> },
          { path: '/resumes/:resumeId', element: <ResumeEditorPage /> },
          { path: '/analysis', element: <AnalysisPage /> },
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
