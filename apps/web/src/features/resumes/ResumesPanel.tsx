import { FileText, Plus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { Skeleton } from '../../components/ui/Skeleton'
import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import {
  createResume,
  deleteResume,
  listResumes,
  updateResume,
  type Resume,
} from '../../lib/resumes'
import './resumes.css'

type LoadStatus = 'loading' | 'ready' | 'error'

function messageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

function formatDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export function ResumesPanel() {
  const { expireSession } = useAuth()

  const [resumes, setResumes] = useState<Resume[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)

  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const applyLoadedResumes = useCallback((data: Resume[]) => {
    setResumes(data)
    setLoadError(null)
    setStatus('ready')
  }, [])

  const applyLoadFailure = useCallback(
    (error: unknown) => {
      if (isUnauthorized(error)) {
        expireSession()
        return
      }
      setLoadError(messageFor(error, 'Unable to load your resumes.'))
      setStatus('error')
    },
    [expireSession],
  )

  useEffect(() => {
    let active = true

    listResumes().then(
      (data) => {
        if (active) applyLoadedResumes(data)
      },
      (error: unknown) => {
        if (active) applyLoadFailure(error)
      },
    )

    return () => {
      active = false
    }
  }, [applyLoadedResumes, applyLoadFailure])

  async function refresh() {
    try {
      applyLoadedResumes(await listResumes())
    } catch (error: unknown) {
      applyLoadFailure(error)
    }
  }

  function retry() {
    setStatus('loading')
    void refresh()
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = newTitle.trim()
    if (!title || saving) return

    setSaving(true)
    setFormError(null)
    try {
      await createResume({ title })
      setCreating(false)
      setNewTitle('')
      await refresh()
    } catch (error: unknown) {
      if (isUnauthorized(error)) {
        expireSession()
        return
      }
      setFormError(messageFor(error, 'Unable to create the resume.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleRename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const title = editTitle.trim()
    if (!title || busyId) return

    setBusyId(id)
    setFormError(null)
    try {
      await updateResume(id, { title })
      setEditingId(null)
      await refresh()
    } catch (error: unknown) {
      if (isUnauthorized(error)) {
        expireSession()
        return
      }
      setFormError(messageFor(error, 'Unable to rename the resume.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    if (busyId) return

    setBusyId(id)
    setFormError(null)
    try {
      await deleteResume(id)
      setDeletingId(null)
      await refresh()
    } catch (error: unknown) {
      if (isUnauthorized(error)) {
        expireSession()
        return
      }
      setFormError(messageFor(error, 'Unable to delete the resume.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card>
      <div className="resumes__header">
        <div className="resumes__heading">
          <h2 className="dashboard__card-title">Your resumes</h2>
          <p className="resumes__count">
            {status === 'ready'
              ? `${resumes.length} saved ${resumes.length === 1 ? 'document' : 'documents'}`
              : 'Documents saved in your workspace'}
          </p>
        </div>
        {status === 'ready' && resumes.length > 0 && !creating ? (
          <Button
            size="sm"
            onClick={() => {
              setNewTitle('')
              setFormError(null)
              setCreating(true)
            }}
          >
            <Plus size={15} aria-hidden="true" />
            New resume
          </Button>
        ) : null}
      </div>

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      {creating ? (
        <form className="resumes__create-form" onSubmit={handleCreate}>
          <label className="ui-field__label" htmlFor="new-resume-title">
            Resume title
          </label>
          <Input
            id="new-resume-title"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Product Designer resume"
            maxLength={255}
            required
          />
          <div className="resumes__create-actions">
            <Button type="submit" size="sm" loading={saving}>
              Save resume
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={() => {
                setCreating(false)
                setFormError(null)
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {status === 'loading' ? (
        <div className="resumes__skeletons" aria-hidden="true">
          <Skeleton className="resumes__skeleton-title" />
          <Skeleton className="resumes__skeleton-date" />
          <Skeleton className="resumes__skeleton-title" />
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="resumes__error">
          <Alert tone="error">
            {loadError ?? 'Unable to load your resumes.'}
          </Alert>
          <Button size="sm" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : null}

      {status === 'ready' && resumes.length === 0 && !creating ? (
        <EmptyState
          icon={<FileText size={24} aria-hidden="true" />}
          title="No resumes yet"
          description="Create your first document to start building your workspace."
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus size={16} aria-hidden="true" />
              Create resume
            </Button>
          }
        />
      ) : null}

      {resumes.length > 0 && status === 'ready' ? (
        <ul className="resumes__list">
          {resumes.map((resume) => (
            <li className="resumes__item" key={resume.id}>
              {editingId === resume.id ? (
                <form
                  className="resumes__edit-form"
                  onSubmit={(event) => void handleRename(event, resume.id)}
                >
                  <label className="sr-only" htmlFor={`edit-${resume.id}`}>
                    New title for {resume.title}
                  </label>
                  <Input
                    id={`edit-${resume.id}`}
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    maxLength={255}
                    required
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={busyId === resume.id}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === resume.id}
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <>
                  <div className="resumes__item-main">
                    <div>
                      <p className="resumes__item-title">{resume.title}</p>
                      <p className="resumes__item-date">
                        Updated {formatDate(resume.updated_at)}
                      </p>
                    </div>
                    <div className="resumes__item-actions">
                      <Link to={`/resumes/${resume.id}`}>
                        <Button size="sm" variant="secondary">
                          Open
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId !== null}
                        onClick={() => {
                          setEditTitle(resume.title)
                          setEditingId(resume.id)
                        }}
                      >
                        Rename
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId !== null}
                        onClick={() => setDeletingId(resume.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  {deletingId === resume.id ? (
                    <div className="resumes__confirm">
                      <span>Delete “{resume.title}”? This cannot be undone.</span>
                      <div className="resumes__item-actions">
                        <Button
                          size="sm"
                          variant="danger"
                          loading={busyId === resume.id}
                          onClick={() => void handleDelete(resume.id)}
                        >
                          Delete
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === resume.id}
                          onClick={() => setDeletingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  )
}
