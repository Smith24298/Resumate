import { describe, expect, it } from 'vitest'
import { formatMigrationIssues, migrateDocument } from '../migrate'
import { sampleResumeDocument } from '../sample'

describe('migrateDocument', () => {
  it('accepts a valid v1 document', () => {
    const result = migrateDocument(JSON.parse(JSON.stringify(sampleResumeDocument)))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.document.meta.title).toBe(sampleResumeDocument.meta.title)
  })

  it('returns readable typed errors for malformed input', () => {
    const result = migrateDocument({ schemaVersion: 1, meta: {}, sections: [] })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toContain('invalid field')
      expect(formatMigrationIssues(result.issues).join(' ')).toContain('meta')
    }
  })

  it('rejects unsupported schema versions without throwing', () => {
    const result = migrateDocument({ schemaVersion: 99, meta: { title: 'Future' } })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues[0].path).toBe('schemaVersion')
  })
})
