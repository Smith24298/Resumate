import { UserRound } from 'lucide-react'

import { Card } from '../../components/ui/Card'
import { useAuth } from '../../context/authContext'
import { ResumesPanel } from '../resumes/ResumesPanel'
import './dashboard.css'

export function DashboardPage() {
  const { user } = useAuth()

  if (!user) return null

  const firstName = user.full_name.trim().split(/\s+/)[0] ?? user.full_name

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <p className="dashboard__eyebrow">Workspace</p>
        <h1 className="dashboard__title">Welcome back, {firstName}</h1>
        <p className="dashboard__description">
          Your account is ready. Resume tools will appear here as they are
          connected to the platform.
        </p>
      </header>

      <div className="dashboard__grid">
        <Card>
          <h2 className="dashboard__card-title">Account</h2>
          <dl className="dashboard__details">
            <div className="dashboard__detail">
              <dt>Name</dt>
              <dd>{user.full_name}</dd>
            </div>
            <div className="dashboard__detail">
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div className="dashboard__detail">
              <dt>Session</dt>
              <dd>
                <span className="dashboard__status">
                  <UserRound size={14} aria-hidden="true" />
                  Signed in
                </span>
              </dd>
            </div>
          </dl>
        </Card>

        <div className="dashboard__resumes">
          <ResumesPanel />
        </div>
      </div>
    </div>
  )
}
