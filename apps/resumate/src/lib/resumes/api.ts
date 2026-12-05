// Typed resume endpoints. The Axios response interceptor refreshes an expired
// access cookie once and retries, so these wrappers stay a direct map of routes.
import { ApiError, apiRequest, apiRequestBlob } from '../apiClient'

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

export const resumeApi = {
  list(): Promise<ResumeRecord[]> {
    return apiRequest<ResumeRecord[]>('/resumes/')
  },

  get(id: string): Promise<ResumeRecord> {
    return apiRequest<ResumeRecord>(`/resumes/${encodeURIComponent(id)}`)
  },

  create(payload: ResumeCreatePayload): Promise<ResumeRecord> {
    return apiRequest<ResumeRecord>('/resumes/', {
      method: 'POST',
      body: payload,
    })
  },

  update(id: string, payload: ResumeUpdatePayload): Promise<ResumeRecord> {
    return apiRequest<ResumeRecord>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  remove(id: string): Promise<void> {
    return apiRequest<void>(`/resumes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async exportPdf(
    id: string,
    payload?: { title?: string; content?: Record<string, unknown> },
  ): Promise<{ blob: Blob; filename: string | null }> {
    return apiRequestBlob(`/resumes/${encodeURIComponent(id)}/export/pdf`, {
      method: 'POST',
      accept: 'application/pdf',
      ...(payload ? { body: payload } : {}),
    })
  },
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}
