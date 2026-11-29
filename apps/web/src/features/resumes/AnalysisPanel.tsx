import { ScanText } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { FormField } from '../../components/ui/FormField'
import { Textarea } from '../../components/ui/Textarea'
import { useAuth } from '../../context/authContext'
import { analyzeResume, type AnalysisResult } from '../../lib/analysis'
import { ApiError } from '../../lib/api'
import './editor.css'

export function AnalysisPanel({ resumeId }: { resumeId: string }) {
  const { expireSession } = useAuth()
  const [jobDescription, setJobDescription] = useState('')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (analyzing) return

    const description = jobDescription.trim()
    if (description.length < 20) {
      setError('Enter a job description of at least 20 characters.')
      return
    }

    setAnalyzing(true)
    setError(null)
    try {
      setResult(await analyzeResume(resumeId, description))
    } catch (reason: unknown) {
      if (reason instanceof ApiError && reason.status === 401) {
        expireSession()
        return
      }
      setError(
        reason instanceof ApiError
          ? reason.message
          : 'Unable to analyze this resume. Please try again.',
      )
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <Card>
      <div className="editor__section-head">
        <div>
          <h2>Job match analysis</h2>
          <p className="editor__meta">
            Compares your resume with a real job description. The score reflects
            keyword coverage and completed resume sections.
          </p>
        </div>
        <ScanText size={22} aria-hidden="true" />
      </div>

      <form className="analysis__form" onSubmit={handleSubmit}>
        <FormField
          label="Job description"
          htmlFor="job-description"
          hint="Paste the full description so the analysis can use the actual requirements."
        >
          <Textarea
            id="job-description"
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder="Paste the job description here…"
            maxLength={20_000}
            required
          />
        </FormField>
        <div>
          <Button type="submit" loading={analyzing}>
            {analyzing ? 'Analyzing…' : 'Analyze match'}
          </Button>
        </div>
      </form>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {result ? (
        <div className="analysis" aria-live="polite">
          <div className="analysis__score">
            <span className="analysis__score-value">{result.score}</span>
            <span className="analysis__score-label">
              / 100 · {result.keyword_coverage}% keyword coverage
            </span>
          </div>
          <Alert tone={result.score >= 75 ? 'success' : 'info'}>
            {result.summary}
          </Alert>

          <div className="analysis__columns">
            <div>
              <h3 className="editor__section-head">Matched terms</h3>
              <div className="editor__tags">
                {result.matched_keywords.length > 0 ? (
                  result.matched_keywords.map((keyword) => (
                    <span className="editor__tag" key={keyword}>
                      {keyword}
                    </span>
                  ))
                ) : (
                  <span className="editor__meta">No matched terms yet.</span>
                )}
              </div>
            </div>
            <div>
              <h3 className="editor__section-head">Missing terms</h3>
              <div className="editor__tags analysis__missing-tags">
                {result.missing_keywords.length > 0 ? (
                  result.missing_keywords.map((keyword) => (
                    <span className="editor__tag" key={keyword}>
                      {keyword}
                    </span>
                  ))
                ) : (
                  <span className="editor__meta">No missing terms.</span>
                )}
              </div>
            </div>
          </div>

          <div className="analysis__columns">
            <div>
              <h3>Strengths</h3>
              <ul className="analysis__list">
                {result.strengths.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Suggestions</h3>
              <ul className="analysis__list">
                {result.suggestions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  )
}
