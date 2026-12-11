import type { ReviewField, ReviewEntry, ReviewSection } from '../../types/resumeImport'

/** Human-readable month names for date display. */
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

/**
 * Format an Affinda-derived date string (e.g. "2022-01", "2022-01-15", "2022")
 * into a human-readable form that respects precision.
 *
 * - "2022-01"   -> "Jan 2022"
 * - "2022-01-15" -> "Jan 15, 2022"
 * - "2022"      -> "2022"
 * - null/empty  -> null
 */
export function formatDate(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null

  const parts = value.split('-')
  if (parts.length >= 2) {
    const year = parts[0]
    const monthIndex = parseInt(parts[1], 10) - 1
    const month = MONTHS[monthIndex] ?? parts[1]
    if (parts.length >= 3) {
      return `${month} ${parseInt(parts[2], 10)}, ${year}`
    }
    return `${month} ${year}`
  }
  return value
}

/**
 * Format a date range from the separate start_date / end_date / is_current
 * fields produced by the review builder.
 *
 * Examples:
 *   { start: "2022-01", end: null, current: true }  -> "Jan 2022 – Present"
 *   { start: "2020-03", end: "2022-05", current: false } -> "Mar 2020 – May 2022"
 *   { start: "2018", end: null, current: false } -> "2018"
 */
export function formatDateRange({
  start,
  end,
  current,
}: {
  start: string | null | undefined
  end: string | null | undefined
  current: boolean | null | undefined
}): string | null {
  const startLabel = formatDate(start)
  if (!startLabel) {
    if (current) return 'Present'
    return end ? formatDate(end) : null
  }

  if (current) return `${startLabel} – Present`
  const endLabel = end ? formatDate(end) : null
  if (!endLabel) return startLabel
  return `${startLabel} – ${endLabel}`
}

/**
 * Extract a human-readable string from a ReviewField value, handling
 * strings, numbers, booleans, lists, and objects (picking known keys).
 */
export function fieldDisplayValue(field: ReviewField): string {
  const { value, value_type } = field
  if (value === null || value === undefined) return ''

  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)

  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
      .join(', ')
  }

  if (typeof value === 'object') {
    const o = value as Record<string, unknown>
    for (const k of [
      'formatted', 'name', 'label', 'raw', 'url', 'text', 'value',
      'city', 'institution', 'title',
    ]) {
      const v = o[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
    // value_type "object" but no readable key: show a short summary
    if (value_type === 'object') {
      const keys = Object.keys(o)
      if (keys.length) return `{${keys.join(', ')}}`
    }
    return String(value)
  }

  return String(value)
}

/** Extract a short readable label for a skill field (object or scalar). */
export function skillName(field: ReviewField): string {
  const { value, label } = field
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'object' && value !== null) {
    const o = value as Record<string, unknown>
    for (const k of ['name', 'raw', 'label', 'value', 'title']) {
      const v = o[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
  }
  return label || 'Skill'
}

/** Whether a field represents technical/parser metadata that should be hidden by default. */
export function isTechnicalMetadata(field: ReviewField): boolean {
  const key = field.key.toLowerCase()
  return (
    key === 'rawtext' ||
    key === 'redactedtext' ||
    key === 'headshot' ||
    key === 'occupation' ||
    key.startsWith('unknown_') ||
    key.startsWith('location_') ||
    key === 'accreditation_raw'
  )
}

/** Whether a field's value is a complex object best shown in a details disclosure. */
export function isComplexObject(field: ReviewField): boolean {
  return field.value_type === 'object' && typeof field.value === 'object' && field.value !== null
}

/** Count warnings across sections and entries. */
export function countWarnings(sections: ReviewSection[]): number {
  let total = sections.reduce((n, s) => n + s.warnings.length, 0)
  for (const s of sections) {
    for (const e of s.entries) {
      total += e.warnings.length
    }
  }
  return total
}

/** Collect all field-level warnings from sections and entries. */
export function collectFieldWarnings(sections: ReviewSection[]): Array<{
  sectionId: string
  entryId: string
  fieldId: string
  message: string
}> {
  const out: Array<{
    sectionId: string
    entryId: string
    fieldId: string
    message: string
  }> = []
  for (const s of sections) {
    for (const e of s.entries) {
      for (const f of e.fields) {
        if (f.warning) {
          out.push({ sectionId: s.id, entryId: e.id, fieldId: f.id, message: f.warning })
        }
      }
    }
  }
  return out
}

/** Find a field by ID within a section's entries. */
export function findField(
  sections: ReviewSection[],
  fieldId: string,
): { section: ReviewSection; entry: ReviewEntry; field: ReviewField } | null {
  for (const s of sections) {
    for (const e of s.entries) {
      const f = e.fields.find((field) => field.id === fieldId)
      if (f) return { section: s, entry: e, field: f }
    }
  }
  return null
}
