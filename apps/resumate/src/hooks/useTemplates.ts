import { useCallback, useEffect, useState } from 'react'
import {
  templatesApi,
  type ResumeTemplateRecord,
} from '../lib/templates/api'

export type TemplatesStatus = 'loading' | 'ready' | 'error'

export function useTemplates(): {
  templates: ResumeTemplateRecord[]
  status: TemplatesStatus
  error: string | null
  reload: () => void
} {
  const [templates, setTemplates] = useState<ResumeTemplateRecord[]>([])
  const [status, setStatus] = useState<TemplatesStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    setStatus('loading')
    setError(null)
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    void templatesApi
      .list()
      .then((records) => {
        if (cancelled) return
        setTemplates(records)
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setError(
          cause instanceof Error ? cause.message : 'Could not load templates',
        )
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [attempt])

  return { templates, status, error, reload }
}
