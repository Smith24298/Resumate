import type { ResumeImportResponse, ReviewEntry, ReviewField, ReviewSection, ReviewUpdateRequest } from '../../types/resumeImport'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function toPatchPayload(review: ResumeImportResponse): ReviewUpdateRequest {
  return { sections: review.sections, warnings: review.warnings }
}

export function countSelected(review: ResumeImportResponse | null): { sections: number; entries: number; fields: number } {
  if (!review) return { sections: 0, entries: 0, fields: 0 }
  let sections = 0
  let entries = 0
  let fields = 0
  for (const s of review.sections) {
    if (s.selected) sections += 1
    for (const e of s.entries) {
      if (e.selected) entries += 1
      for (const f of e.fields) if (f.selected) fields += 1
    }
  }
  return { sections, entries, fields }
}

export function updateSection(review: ResumeImportResponse, sectionId: string, updater: (s: ReviewSection) => ReviewSection): ResumeImportResponse {
  return { ...review, sections: review.sections.map((s) => (s.id === sectionId ? updater(s) : s)) }
}

export function updateEntry(section: ReviewSection, entryId: string, updater: (e: ReviewEntry) => ReviewEntry): ReviewSection {
  const entries = section.entries.map((e) => (e.id === entryId ? updater(e) : e))
  return { ...section, entries, selected: entries.some((e) => e.selected) ? section.selected : false }
}

export function updateField(entry: ReviewEntry, fieldId: string, updater: (f: ReviewField) => ReviewField): ReviewEntry {
  const fields = entry.fields.map((f) => (f.id === fieldId ? updater(f) : f))
  return { ...entry, fields, selected: fields.some((f) => f.selected) ? entry.selected : false }
}

export function setSectionSelected(section: ReviewSection, selected: boolean): ReviewSection {
  return {
    ...section,
    selected,
    entries: section.entries.map((e) => ({
      ...e,
      selected,
      fields: e.fields.map((f) => ({ ...f, selected })),
    })),
  }
}

export function setEntrySelected(section: ReviewSection, entryId: string, selected: boolean): ReviewSection {
  const next = {
    ...section,
    entries: section.entries.map((e) =>
      e.id === entryId ? { ...e, selected, fields: e.fields.map((f) => ({ ...f, selected })) } : e,
    ),
  }
  return { ...next, selected: selected ? true : next.entries.some((e) => e.selected) }
}

export function setFieldSelected(section: ReviewSection, entryId: string, fieldId: string, selected: boolean): ReviewSection {
  const next = {
    ...section,
    entries: section.entries.map((e) => {
      if (e.id !== entryId) return e
      const fields = e.fields.map((f) => (f.id === fieldId ? { ...f, selected } : f))
      return { ...e, fields, selected: selected ? true : fields.some((f) => f.selected) }
    }),
  }
  return { ...next, selected: next.entries.some((e) => e.selected) ? next.selected || selected : false }
}

export function setFieldValue(section: ReviewSection, entryId: string, fieldId: string, value: ReviewField['value']): ReviewSection {
  return {
    ...section,
    entries: section.entries.map((e) =>
      e.id === entryId
        ? { ...e, fields: e.fields.map((f) => (f.id === fieldId ? { ...f, value } : f)) }
        : e,
    ),
  }
}

export function removeEntry(section: ReviewSection, entryId: string): ReviewSection {
  const entries = section.entries.filter((e) => e.id !== entryId)
  return { ...section, entries, selected: entries.length === 0 ? false : section.selected && entries.some((e) => e.selected) }
}

export function displayValue(field: ReviewField): string {
  const v = field.value
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(', ')
  if (typeof v === 'object') {
    // common Affinda shapes
    const o = v as Record<string, unknown>
    for (const k of ['formatted', 'name', 'label', 'raw', 'url', 'text', 'value', 'city', 'institution']) {
      const val = o[k]
      if (typeof val === 'string' && val.trim()) return val
    }
    return JSON.stringify(v)
  }
  return String(v)
}

export function isComplexValue(field: ReviewField): boolean {
  return field.value_type === 'object' || field.value_type === 'list' || (typeof field.value === 'object' && field.value !== null)
}
