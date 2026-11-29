import { UserRound } from 'lucide-react'

import { Card } from '../../components/ui/Card'
import { useAuth } from '../../context/authContext'
import './profile.css'

export function ProfilePage() {
  const { user } = useAuth()

  return (
    <div className="editor">
      <header className="editor__header">
        <div className="editor__heading">
          <p className="dashboard__eyebrow">Account</p>
          <h1 className="editor__title">Profile</h1>
          <p className="editor__meta">
            Details associated with your Resumate account.
          </p>
        </div>
      </header>

      <Card>
        <div className="profile__identity">
          <span className="profile__avatar">
            <UserRound size={24} aria-hidden="true" />
          </span>
          <div>
            <h2>{user?.full_name}</h2>
            <p className="editor__meta">{user?.email}</p>
          </div>
        </div>
        <dl className="dashboard__details">
          <div className="dashboard__detail">
            <dt>Account ID</dt>
            <dd className="profile__id">{user?.id}</dd>
          </div>
        </dl>
      </Card>
    </div>
  )
}
