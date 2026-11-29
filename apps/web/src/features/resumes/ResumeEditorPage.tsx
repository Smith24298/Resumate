import { ArrowLeft, Download, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { FormField } from '../../components/ui/FormField'
import { Input } from '../../components/ui/Input'
import { Spinner } from '../../components/ui/Spinner'
import { Textarea } from '../../components/ui/Textarea'
import { useAuth } from '../../context/authContext'
import { ApiError } from '../../lib/api'
import {
  downloadResumePdf,
  getResume,
  updateResume,
  type EducationEntry,
  type ExperienceEntry,
  type Resume,
  type ResumeContent,
} from '../../lib/resumes'
import { AnalysisPanel } from './AnalysisPanel'
import './editor.css'

type LoadStatus = 'loading' | 'ready' | 'error' | 'notfound'

const newExperience: ExperienceEntry = {
  company: '',
  role: '',
  start_date: '',
  end_date: '',
  description: '',
}

const newEducation: EducationEntry = {
  school: '',
  degree: '',
  field_of_study: '',
  graduation_year: '',
}

function formatDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed)
}

export function ResumeEditorPage() {
  const { resumeId = '' } = useParams()
  const { expireSession } = useAuth()

  const [resume, setResume] = useState<Resume | null>(null)
  const [draft, setDraft] = useState<Resume | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let active = true

    getResume(resumeId).then(
      (data) => {
        if (!active) return
        setResume(data)
        setDraft(data)
        setStatus('ready')
      },
      (reason: unknown) => {
        if (!active) return
        if (reason instanceof ApiError && reason.status === 401) {
          expireSession()
          return
        }
        if (reason instanceof ApiError && reason.status === 404) {
          setStatus('notfound')
          return
        }
        setLoadError(
          reason instanceof ApiError
            ? reason.message
            : 'Unable to load this resume.',
        )
        setStatus('error')
      },
    )

    return () => {
      active = false
    }
  }, [resumeId, expireSession])

  function updateContent(updater: (content: ResumeContent) => ResumeContent) {
    setSaved(false)
    setDraft((current) =>
      current ? { ...current, content: updater(current.content) } : current,
    )
  }

  function updateExperience(
    index: number,
    key: keyof ExperienceEntry,
    value: string,
  ) {
    updateContent((content) => ({
      ...content,
      experience: content.experience.map((entry, position) =>
        position === index ? { ...entry, [key]: value } : entry,
      ),
    }))
  }

  function updateEducation(
    index: number,
    key: keyof EducationEntry,
    value: string,
  ) {
    updateContent((content) => ({
      ...content,
      education: content.education.map((entry, position) =>
        position === index ? { ...entry, [key]: value } : entry,
      ),
    }))
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || saving) return

    const title = draft.title.trim()
    if (!title) {
      setFormError('Enter a resume title.')
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      const content: ResumeContent = {
        ...draft.content,
        skills: draft.content.skills
          .map((skill) => skill.trim())
          .filter(Boolean),
      }
      const updated = await updateResume(resumeId, { title, content })
      setResume(updated)
      setDraft(updated)
      setSaved(true)
    } catch (reason: unknown) {
      if (reason instanceof ApiError && reason.status === 401) {
        expireSession()
        return
      }
      setFormError(
        reason instanceof ApiError
          ? reason.message
          : 'Unable to save your resume.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDownload() {
    if (downloading) return
    setDownloading(true)
    setFormError(null)
    try {
      await downloadResumePdf(resumeId, draft?.title ?? 'resume')
    } catch (reason: unknown) {
      if (reason instanceof ApiError && reason.status === 401) {
        expireSession()
        return
      }
      setFormError(
        reason instanceof ApiError
          ? reason.message
          : 'Unable to download the PDF.',
      )
    } finally {
      setDownloading(false)
    }
  }

  if (status === 'loading') {
    return (
      <Card>
        <Spinner label="Loading resume" /> <span>Loading resume…</span>
      </Card>
    )
  }

  if (status === 'notfound') {
    return (
      <Card>
        <Alert tone="error">This resume could not be found.</Alert>
        <p className="editor__meta">
          It may have been deleted or belong to another account.
        </p>
        <Link to="/">
          <Button variant="secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to dashboard
          </Button>
        </Link>
      </Card>
    )
  }

  if (status === 'error' || !draft) {
    return (
      <Card>
        <Alert tone="error">
          {loadError ?? 'Unable to load this resume.'}
        </Alert>
        <Button
          variant="secondary"
          onClick={() => window.location.reload()}
        >
          Try again
        </Button>
      </Card>
    )
  }

  const content = draft.content

  return (
    <div className="editor">
      <header className="editor__header">
        <div className="editor__heading">
          <Link to="/" className="editor__meta">
            <ArrowLeft size={14} aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="editor__title">{draft.title}</h1>
          <p className="editor__meta">
            Last updated {formatDate(resume?.updated_at ?? draft.updated_at)}
          </p>
        </div>
        <div className="editor__actions">
          <Button
            variant="secondary"
            loading={downloading}
            onClick={() => void handleDownload()}
          >
            <Download size={16} aria-hidden="true" />
            Download PDF
          </Button>
        </div>
      </header>

      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {saved ? <Alert tone="success">Resume saved.</Alert> : null}

      <div className="editor__grid">
        <Card>
          <form className="editor__form" onSubmit={handleSave}>
            <FormField label="Title" htmlFor="resume-title">
              <Input
                id="resume-title"
                value={draft.title}
                onChange={(event) => {
                  setSaved(false)
                  setDraft((current) =>
                    current
                      ? { ...current, title: event.target.value }
                      : current,
                  )
                }}
                maxLength={255}
                required
              />
            </FormField>

            <div className="editor__section">
              <FormField label="Professional summary" htmlFor="resume-summary">
                <Textarea
                  id="resume-summary"
                  value={content.summary}
                  onChange={(event) =>
                    updateContent((current) => ({
                      ...current,
                      summary: event.target.value,
                    }))
                  }
                  maxLength={5_000}
                />
              </FormField>
            </div>

            <div className="editor__section">
              <FormField
                label="Skills"
                htmlFor="resume-skills"
                hint="Separate skills with commas."
              >
                <Textarea
                  id="resume-skills"
                  value={content.skills.join(', ')}
                  onChange={(event) =>
                    updateContent((current) => ({
                      ...current,
                      skills: event.target.value.split(','),
                    }))
                  }
                  rows={2}
                />
              </FormField>
            </div>

            <div className="editor__section">
              <div className="editor__section-head">
                <h2>Experience</h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    updateContent((current) => ({
                      ...current,
                      experience: [...current.experience, { ...newExperience }],
                    }))
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Add
                </Button>
              </div>
              {content.experience.map((entry, index) => (
                <div className="editor__entry" key={index}>
                  <div className="editor__entry-row">
                    <Input
                      aria-label={`Role ${index + 1}`}
                      placeholder="Role"
                      value={entry.role}
                      onChange={(event) =>
                        updateExperience(index, 'role', event.target.value)
                      }
                    />
                    <Input
                      aria-label={`Company ${index + 1}`}
                      placeholder="Company"
                      value={entry.company}
                      onChange={(event) =>
                        updateExperience(index, 'company', event.target.value)
                      }
                    />
                  </div>
                  <div className="editor__entry-row">
                    <Input
                      aria-label={`Start date ${index + 1}`}
                      placeholder="Start date"
                      value={entry.start_date}
                      onChange={(event) =>
                        updateExperience(
                          index,
                          'start_date',
                          event.target.value,
                        )
                      }
                    />
                    <Input
                      aria-label={`End date ${index + 1}`}
                      placeholder="End date"
                      value={entry.end_date}
                      onChange={(event) =>
                        updateExperience(index, 'end_date', event.target.value)
                      }
                    />
                  </div>
                  <Textarea
                    aria-label={`Description ${index + 1}`}
                    placeholder="What did you accomplish?"
                    value={entry.description}
                    onChange={(event) =>
                      updateExperience(index, 'description', event.target.value)
                    }
                  />
                  <div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updateContent((current) => ({
                          ...current,
                          experience: current.experience.filter(
                            (_, position) => position !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="editor__section">
              <div className="editor__section-head">
                <h2>Education</h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    updateContent((current) => ({
                      ...current,
                      education: [...current.education, { ...newEducation }],
                    }))
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Add
                </Button>
              </div>
              {content.education.map((entry, index) => (
                <div className="editor__entry" key={index}>
                  <div className="editor__entry-row">
                    <Input
                      aria-label={`Degree ${index + 1}`}
                      placeholder="Degree"
                      value={entry.degree}
                      onChange={(event) =>
                        updateEducation(index, 'degree', event.target.value)
                      }
                    />
                    <Input
                      aria-label={`Field of study ${index + 1}`}
                      placeholder="Field of study"
                      value={entry.field_of_study}
                      onChange={(event) =>
                        updateEducation(
                          index,
                          'field_of_study',
                          event.target.value,
                        )
                      }
                    />
                  </div>
                  <div className="editor__entry-row">
                    <Input
                      aria-label={`School ${index + 1}`}
                      placeholder="School"
                      value={entry.school}
                      onChange={(event) =>
                        updateEducation(index, 'school', event.target.value)
                      }
                    />
                    <Input
                      aria-label={`Graduation year ${index + 1}`}
                      placeholder="Graduation year"
                      value={entry.graduation_year}
                      onChange={(event) =>
                        updateEducation(
                          index,
                          'graduation_year',
                          event.target.value,
                        )
                      }
                    />
                  </div>
                  <div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updateContent((current) => ({
                          ...current,
                          education: current.education.filter(
                            (_, position) => position !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="editor__footer">
              <Button type="submit" loading={saving}>
                <Save size={16} aria-hidden="true" />
                Save changes
              </Button>
              {saved ? <span className="editor__meta">All changes saved.</span> : null}
            </div>
          </form>
        </Card>

        <Card>
          <div className="editor__preview">
            <h2>Preview</h2>
            <div className="editor__preview-paper">
              <p className="editor__preview-name">{draft.title}</p>

              {content.summary ? (
                <div className="editor__preview-section">
                  <h3>Summary</h3>
                  <p className="editor__preview-text">{content.summary}</p>
                </div>
              ) : null}

              {content.skills.length > 0 ? (
                <div className="editor__preview-section">
                  <h3>Skills</h3>
                  <div className="editor__tags">
                    {content.skills.map((skill) => (
                      <span className="editor__tag" key={skill}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {content.experience.length > 0 ? (
                <div className="editor__preview-section">
                  <h3>Experience</h3>
                  {content.experience.map((entry, index) => (
                    <div className="editor__entry-preview" key={index}>
                      <p>
                        {[entry.role, entry.company]
                          .filter(Boolean)
                          .join(' · ')}
                        {entry.start_date || entry.end_date
                          ? ` (${entry.start_date} – ${entry.end_date})`
                          : ''}
                      </p>
                      {entry.description ? <p>{entry.description}</p> : null}
                    </div>
                  ))}
                </div>
              ) : null}

              {content.education.length > 0 ? (
                <div className="editor__preview-section">
                  <h3>Education</h3>
                  {content.education.map((entry, index) => (
                    <div className="editor__entry-preview" key={index}>
                      <p>
                        {[
                          entry.degree,
                          entry.field_of_study,
                          entry.school,
                          entry.graduation_year,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </Card>
      </div>

      <AnalysisPanel resumeId={resumeId} />
    </div>
  )
}
