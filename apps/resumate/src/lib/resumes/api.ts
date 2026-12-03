import { ApiError, apiRequest, apiRequestBlob } from '../apiClient'
import { refreshSessionOnce } from '../auth/session'
import { announceSessionExpired } from '../auth/sessionEvents'

/** Mirrors the backend `ResumeResponse` schema. */
export interface ResumeRecord {
  id: string
  title: string
  content: Record<string, unknown>
  user_id: string
  created_at: string
  updated_at: string
}

export interface ResumeCreatePayload {
  title: string
  content: Record<string, unknown>
}

export type ResumeUpdatePayload = Partial<ResumeCreatePayload>

type RequestOptions = {
  method?: 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

/**
 * Resume routes require the access cookie. If it has expired, use the shared
 * one-shot refresh and retry; a failed refresh ends the frontend session.
 */
async function requestWithRefresh<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  try {
    return await apiRequest<T>(path, options)
  } catch (error) {
    if (!isUnauthorized(error)) throw error

    try {
      await refreshSessionOnce()
    } catch {
      announceSessionExpired()
      throw error
    }

    return apiRequest<T>(path, options)
  }
}

export const resumeApi = {
  list(): Promise<ResumeRecord[]> {
    return requestWithRefresh<ResumeRecord[]>('/resumes/')
  },

  get(id: string): Promise<ResumeRecord> {
    return requestWithRefresh<ResumeRecord>(`/resumes/${encodeURIComponent(id)}`)
  },

  create(payload: ResumeCreatePayload): Promise<ResumeRecord> {
    return requestWithRefresh<ResumeRecord>('/resumes/', {
      method: 'POST',
      body: payload,
    })
  },

  update(id: string, payload: ResumeUpdatePayload): Promise<ResumeRecord> {
    return requestWithRefresh<ResumeRecord>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  remove(id: string): Promise<void> {
    return requestWithRefresh<void>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async exportPdf(
    id: string,
    payload?: { title?: string; content?: Record<string, unknown> },
  ): Promise<{ blob: Blob; filename: string | null }> {
    const path = `/resumes/${encodeURIComponent(id)}/export/pdf`
    const options = {
      method: 'POST' as const,
      accept: 'application/pdf',
      ...(payload ? { body: payload } : {}),
    }
    try {
      const result = await apiRequestBlob(path, options)
      return { blob: result.blob, filename: result.filename }
    } catch (error) {
      if (!isUnauthorized(error)) throw error
      try {
        await refreshSessionOnce()
      } catch {
        announceSessionExpired()
        throw error
      }
      const result = await apiRequestBlob(path, options)
      return { blob: result.blob, filename: result.filename }
    }
  },
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}
