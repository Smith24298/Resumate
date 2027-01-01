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

/** Mirrors the backend `ShareLinkSummary` schema. */
export interface ShareLinkSummary {
  id: string
  resume_id: string
  role: 'reader' | 'reviewer'
  label: string
  expires_at: string | null
  revoked_at: string | null
  last_accessed_at: string | null
  access_count: number
  version_id: string | null
  pinned_version_number: number | null
  pinned: boolean
  allow_download_pdf: boolean
  comment_count: number
  pending_suggestions: number
  is_active: boolean
  created_at: string
  updated_at: string
}

/** Mirrors the backend `ShareLinkCreated` schema. */
export interface ShareLinkCreated extends ShareLinkSummary {
  token: string
  share_path: string
}

/** Mirrors the backend `CreateShareRequest` schema. */
export interface CreateShareRequest {
  role?: 'reader' | 'reviewer'
  label?: string
  expires_at?: string
  expires_in_hours?: number
  version_id?: string
  allow_download_pdf?: boolean
}

/** Mirrors the backend `UpdateShareRequest` schema. */
export interface UpdateShareRequest {
  label?: string
  role?: 'reader' | 'reviewer'
  expires_at?: string
  allow_download_pdf?: boolean
}

/** Mirrors the backend `ShareCommentOut` schema. */
export interface ShareCommentOut {
  id: string
  share_id: string
  resume_id: string
  section_id: string | null
  parent_id: string | null
  author_name: string
  is_owner_author: boolean
  body: string
  resolved: boolean
  created_at: string
  updated_at: string
}

/** Mirrors the backend `SuggestedChangeOut` schema. */
export interface SuggestedChangeOut {
  id: string
  share_id: string
  resume_id: string
  section_id: string
  author_name: string
  original_text: string
  proposed_text: string
  rationale: string
  status: 'pending' | 'approved' | 'rejected'
  review_note: string | null
  reviewed_at: string | null
  applied_version_id: string | null
  created_at: string
  updated_at: string
}

/** Mirrors the backend `ReviewCounts` schema. */
export interface ReviewCounts {
  total_comments: number
  unresolved_comments: number
  pending_suggestions: number
}

/** Mirrors the backend `ResumeReviewBundle` schema. */
export interface ResumeReviewBundle {
  shares: ShareLinkSummary[]
  comments: ShareCommentOut[]
  suggestions: SuggestedChangeOut[]
  counts: ReviewCounts
}

/** Mirrors the backend `PublicShareView` schema. */
export interface PublicShareView {
  share_id: string
  role: 'reader' | 'reviewer'
  label: string
  expires_at: string | null
  allow_download_pdf: boolean
  pinned: boolean
  version_number: number | null
  title: string
  content: Record<string, unknown>
  resume_updated_at: string
  owner_display_name: string
  comments: ShareCommentOut[]
  suggestions: SuggestedChangeOut[]
}

/** Mirrors the backend `ApproveSuggestionResponse` schema. */
export interface ApproveSuggestionResponse {
  suggestion: SuggestedChangeOut
  applied: boolean
  resume: ResumeRecord | null
  version_id: string | null
  message: string
}

export interface OwnerCommentRequest {
  body: string
  section_id?: string
  parent_id?: string
}

export interface PublicCommentRequest {
  author_name?: string
  body: string
  section_id?: string
  parent_id?: string
}

export interface SuggestionCreateRequest {
  author_name?: string
  section_id: string
  original_text: string
  proposed_text: string
  rationale?: string
}

export interface ApproveSuggestionRequest {
  review_note?: string
  apply?: boolean
}

export interface RejectSuggestionRequest {
  review_note?: string
}

function shareQuery(opts: { limit?: number; offset?: number } = {}): string {
  const params = new URLSearchParams()
  if (opts.limit !== undefined) params.set('limit', String(opts.limit))
  if (opts.offset !== undefined) params.set('offset', String(opts.offset))
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Share-management endpoints (owner-authenticated). */
export const shareApi = {
  list(
    id: string,
    opts: { limit?: number; offset?: number } = {},
  ): Promise<ShareLinkSummary[]> {
    return apiRequest<ShareLinkSummary[]>(
      `/resumes/${encodeURIComponent(id)}/shares${shareQuery(opts)}`,
    )
  },

  create(id: string, payload: CreateShareRequest): Promise<ShareLinkCreated> {
    return apiRequest<ShareLinkCreated>(`/resumes/${encodeURIComponent(id)}/shares`, {
      method: 'POST',
      body: payload,
    })
  },

  get(shareId: string): Promise<ShareLinkSummary> {
    return apiRequest<ShareLinkSummary>(`/shares/${encodeURIComponent(shareId)}`)
  },

  update(shareId: string, payload: UpdateShareRequest): Promise<ShareLinkSummary> {
    return apiRequest<ShareLinkSummary>(`/shares/${encodeURIComponent(shareId)}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  revoke(shareId: string): Promise<ShareLinkSummary> {
    return apiRequest<ShareLinkSummary>(`/shares/${encodeURIComponent(shareId)}/revoke`, {
      method: 'POST',
    })
  },

  remove(shareId: string): Promise<void> {
    return apiRequest<void>(`/shares/${encodeURIComponent(shareId)}`, {
      method: 'DELETE',
    })
  },

  createComment(
    shareId: string,
    payload: OwnerCommentRequest,
  ): Promise<ShareCommentOut> {
    return apiRequest<ShareCommentOut>(
      `/shares/${encodeURIComponent(shareId)}/comments`,
      { method: 'POST', body: payload },
    )
  },

  resolveComment(
    commentId: string,
    payload: { resolved: boolean },
  ): Promise<ShareCommentOut> {
    return apiRequest<ShareCommentOut>(
      `/shares/comments/${encodeURIComponent(commentId)}/resolve`,
      { method: 'POST', body: payload },
    )
  },

  deleteComment(commentId: string): Promise<void> {
    return apiRequest<void>(`/shares/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    })
  },

  approveSuggestion(
    suggestionId: string,
    payload: ApproveSuggestionRequest,
  ): Promise<ApproveSuggestionResponse> {
    return apiRequest<ApproveSuggestionResponse>(
      `/shares/suggestions/${encodeURIComponent(suggestionId)}/approve`,
      { method: 'POST', body: payload },
    )
  },

  rejectSuggestion(
    suggestionId: string,
    payload: RejectSuggestionRequest,
  ): Promise<SuggestedChangeOut> {
    return apiRequest<SuggestedChangeOut>(
      `/shares/suggestions/${encodeURIComponent(suggestionId)}/reject`,
      { method: 'POST', body: payload },
    )
  },

  getReview(id: string): Promise<ResumeReviewBundle> {
    return apiRequest<ResumeReviewBundle>(`/resumes/${encodeURIComponent(id)}/review`)
  },
}

/** Public share endpoints (token-scoped, no authentication required). */
export const publicShareApi = {
  resolve(token: string): Promise<PublicShareView> {
    return apiRequest<PublicShareView>(`/public/shares/${encodeURIComponent(token)}`)
  },

  createComment(
    token: string,
    payload: PublicCommentRequest,
  ): Promise<ShareCommentOut> {
    return apiRequest<ShareCommentOut>(
      `/public/shares/${encodeURIComponent(token)}/comments`,
      { method: 'POST', body: payload },
    )
  },

  createSuggestion(
    token: string,
    payload: SuggestionCreateRequest,
  ): Promise<SuggestedChangeOut> {
    return apiRequest<SuggestedChangeOut>(
      `/public/shares/${encodeURIComponent(token)}/suggestions`,
      { method: 'POST', body: payload },
    )
  },

  downloadPdf(token: string): Promise<{ blob: Blob; filename: string | null }> {
    return apiRequestBlob(`/public/shares/${encodeURIComponent(token)}/download/pdf`, {
      method: 'GET',
      accept: 'application/pdf',
    })
  },
}
