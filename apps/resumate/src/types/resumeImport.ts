/** Provider-independent extraction review types.
 *  Must match backend `review_schemas.py` (source of truth). Keep separate from
 *  canonical resume document types (`model/schema.ts`).
 */

export type ReviewStatus = 'review_pending' | 'confirmed' | 'cancelled' | 'failed'

export interface ReviewSource {
  filename: string
  parser: string
  parser_version: string | null
}

export interface ReviewWarning {
  code: string
  message: string
  path: string | null
}

export type JsonScalar = string | number | boolean | null
export type JsonValue = JsonScalar | JsonValue[] | { [key: string]: JsonValue }

export type ReviewFieldValueType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'object'
  | 'list'
  | 'null'

export interface ReviewField {
  id: string
  key: string
  label: string
  value: JsonValue
  value_type: ReviewFieldValueType
  selected: boolean
  editable: boolean
  confidence: number | null
  warning: string | null
  original_value: JsonValue
  source_path: string | null
}

export interface ReviewEntry {
  id: string
  selected: boolean
  label: string | null
  fields: ReviewField[]
  warnings: ReviewWarning[]
  confidence: number | null
  source_path: string | null
  source_data: JsonValue
}

export interface ReviewSection {
  id: string
  key: string
  label: string
  selected: boolean
  entries: ReviewEntry[]
  warnings: ReviewWarning[]
  confidence: number | null
  source_path: string | null
  raw_source_data: JsonValue
}

export interface ExtractionReview {
  import_id: string
  status: ReviewStatus
  source: ReviewSource
  sections: ReviewSection[]
  warnings: ReviewWarning[]
}

export interface ResumeImportResponse {
  import_id: string
  status: ReviewStatus
  source: ReviewSource
  sections: ReviewSection[]
  warnings: ReviewWarning[]
  resume_id: string | null
  created_at: string
  updated_at: string
  confirmed_at: string | null
}

export interface ReviewUpdateRequest {
  sections: ReviewSection[]
  warnings?: ReviewWarning[] | null
}

export type ReviewPatchResponse = ResumeImportResponse
