import { apiRequest } from '../apiClient'
import { httpClient } from '../apiClient'
import type { ResumeRecord } from './api'
import type {
  ResumeImportResponse,
  ReviewPatchResponse,
  ReviewUpdateRequest,
} from '../../types/resumeImport'

export const resumeImportApi = {
  create(file: File): Promise<ResumeImportResponse> {
    const form = new FormData()
    form.append('file', file)
    // Use httpClient directly so axios sets multipart boundary.
    return httpClient
      .post<ResumeImportResponse>('/resumes/imports', form)
      .then((r) => r.data)
  },

  get(importId: string): Promise<ResumeImportResponse> {
    return apiRequest<ResumeImportResponse>(`/resumes/imports/${encodeURIComponent(importId)}`)
  },

  patchReview(importId: string, payload: ReviewUpdateRequest): Promise<ReviewPatchResponse> {
    return apiRequest<ReviewPatchResponse>(`/resumes/imports/${encodeURIComponent(importId)}/review`, {
      method: 'PATCH',
      body: payload,
    })
  },

  confirm(importId: string): Promise<ResumeRecord> {
    return apiRequest<ResumeRecord>(`/resumes/imports/${encodeURIComponent(importId)}/confirm`, {
      method: 'POST',
    })
  },
}
