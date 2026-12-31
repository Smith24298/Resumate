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

/** Mirrors the backend `VersionSummary` schema. */
export interface VersionSummary {
  id: string
  resume_id: string
  version_number: number
  source_type: string
  change_summary: string
  title: string
  content_hash: string
  restored_from_version_id: string | null
  created_at: string
  is_current: boolean
}

/** Mirrors the backend `VersionDetail` schema: a VersionSummary plus its content. */
export interface VersionDetail extends VersionSummary {
  content: Record<string, unknown>
  restored_from_version_number: number | null
  created: boolean
}

export interface VersionCompareSectionChange {
  section_id: string
  title: string
  shape: string
  change_type: 'added' | 'removed' | 'modified' | 'unchanged'
  summary: string
  before_text: string[]
  after_text: string[]
  text_diff: Array<{ type: string; text: string }>
}

export interface VersionCompareSummary {
  added_sections: number
  removed_sections: number
  modified_sections: number
  unchanged_sections: number
  text_additions: number
  text_removals: number
  title_changed: boolean
  template_changed: boolean
}

export interface VersionCompareTarget {
  id?: string
  version_number?: number
  title?: string
  created_at?: string
  is_live?: boolean
}

export interface VersionCompareBase {
  id: string
  version_number: number
  title: string
  created_at: string
}

export interface VersionCompareResponse {
  base: VersionCompareBase
  target: VersionCompareTarget
  summary: VersionCompareSummary
  title_change: { before: string; after: string } | null
  template_change: { before: string; after: string } | null
  section_changes: VersionCompareSectionChange[]
}

export interface VersionRestoreResponse {
  resume: ResumeRecord
  version: VersionDetail
}

export interface CreateVersionRequest {
  change_summary?: string
  deduplicate?: boolean
}

export interface RestoreVersionRequest {
  change_summary?: string
  expected_updated_at?: string
}

export interface CompareVersionRequest {
  base_version_id: string
  target_version_id?: string
  include_unchanged?: boolean
}

function versionQuery(opts: { limit?: number; offset?: number; source_type?: string } = {}): string {
  const params = new URLSearchParams()
  if (opts.limit !== undefined) params.set('limit', String(opts.limit))
  if (opts.offset !== undefined) params.set('offset', String(opts.offset))
  if (opts.source_type) params.set('source_type', opts.source_type)
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Version-history endpoints. All send credentials via the shared Axios client. */
export const versionsApi = {
  list(
    id: string,
    opts: { limit?: number; offset?: number; source_type?: string } = {},
  ): Promise<VersionSummary[]> {
    return apiRequest<VersionSummary[]>(
      `/resumes/${encodeURIComponent(id)}/versions${versionQuery(opts)}`,
    )
  },

  create(id: string, payload: CreateVersionRequest): Promise<VersionDetail> {
    return apiRequest<VersionDetail>(`/resumes/${encodeURIComponent(id)}/versions`, {
      method: 'POST',
      body: payload,
    })
  },

  get(id: string, versionId: string): Promise<VersionDetail> {
    return apiRequest<VersionDetail>(
      `/resumes/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`,
    )
  },

  compare(id: string, payload: CompareVersionRequest): Promise<VersionCompareResponse> {
    return apiRequest<VersionCompareResponse>(
      `/resumes/${encodeURIComponent(id)}/versions/compare`,
      { method: 'POST', body: payload },
    )
  },

  compareWith(
    resumeId: string,
    targetVersionId: string,
    baseVersionId: string,
    includeUnchanged: boolean,
  ): Promise<VersionCompareResponse> {
    const params = new URLSearchParams()
    params.set('base_version_id', baseVersionId)
    params.set('include_unchanged', String(includeUnchanged))
    return apiRequest<VersionCompareResponse>(
      `/resumes/${encodeURIComponent(resumeId)}/versions/${encodeURIComponent(targetVersionId)}/compare?${params}`,
    )
  },

  restore(
    id: string,
    versionId: string,
    payload: RestoreVersionRequest,
  ): Promise<VersionRestoreResponse> {
    return apiRequest<VersionRestoreResponse>(
      `/resumes/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST', body: payload },
    )
  },
}
