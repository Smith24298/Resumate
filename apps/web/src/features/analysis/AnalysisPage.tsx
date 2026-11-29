import { FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Spinner } from '../../components/ui/Spinner'
import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import { listResumes, type Resume } from '../../lib/resumes'
import { AnalysisPanel } from '../resumes/AnalysisPanel'
import './analysis-page.css'

type LoadStatus = 'loading' | 'ready' | 'error'

export function AnalysisPage() {
  const { expireSession } = useAuth()
  const [resumes, setResumes] = useState<Resume[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    listResumes().then(
      (data) => {
        if (!active) return
        setResumes(data)
        setSelectedId(data[0]?.id ?? '')
        setStatus('ready')
      },
      (reason: unknown) => {
        if (!active) return
        if (reason instanceof ApiError && reason.status === 401) {
          expireSession()
          return
        }
        setError(
          reason instanceof ApiError
            ? reason.message
            : 'Unable to load your resumes.',
        )
        setStatus('error')
      },
    )

    return () => {
      active = false
    }
  }, [expireSession])

  return (
    <div className="editor">
      <header className="editor__header">
        <div className="editor__heading">
          <p className="dashboard__eyebrow">Workspace</p>
          <h1 className="editor__title">Job analysis</h1>
          <p className="editor__meta">
            Compare a resume against a real job description before applying.
          </p>
        </div>
      </header>

      {status === 'loading' ? (
        <Card>
          <Spinner label="Loading resumes" /> <span>Loading resumes…</span>
        </Card>
      ) : null}

      {status === 'error' ? (
        <Card>
          <Alert tone="error">{error ?? 'Unable to load your resumes.'}</Alert>
        </Card>
      ) : null}

      {status === 'ready' && resumes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText size={24} aria-hidden="true" />}
            title="No resume to analyze"
            description="Create a resume first, then paste a job description to compare them."
            action={
              <Link to="/">
                <Button>Go to dashboard</Button>
              </Link>
            }
          />
        </Card>
      ) : null}

      {status === 'ready' && resumes.length > 0 ? (
        <>
          <Card>
            <label className="ui-field__label" htmlFor="analysis-resume">
              Resume to analyze
            </label>
            <select
              id="analysis-resume"
              className="ui-input analysis-page__select"
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {resumes.map((resume) => (
                <option value={resume.id} key={resume.id}>
                  {resume.title}
                </option>
              ))}
            </select>
          </Card>
          {selectedId ? <AnalysisPanel resumeId={selectedId} /> : null}
        </>
      ) : null}
    </div>
  )
}
