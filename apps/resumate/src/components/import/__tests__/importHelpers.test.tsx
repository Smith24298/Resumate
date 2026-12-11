import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateRange,
  fieldDisplayValue,
  skillName,
  isTechnicalMetadata,
  isComplexObject,
  countWarnings,
  collectFieldWarnings,
  findField,
} from '../importHelpers'
import type { ReviewField, ReviewSection } from '../../../types/resumeImport'

function makeField(overrides: Partial<ReviewField> = {}): ReviewField {
  return {
    id: 'field-1',
    key: 'test_key',
    label: 'Test Label',
    value: 'test value',
    value_type: 'string',
    selected: true,
    editable: true,
    confidence: null,
    warning: null,
    original_value: 'test value',
    source_path: 'data.test',
    ...overrides,
  }
}

describe('formatDate', () => {
  it('formats month-precision dates', () => {
    expect(formatDate('2022-01')).toBe('Jan 2022')
  })

  it('formats day-precision dates', () => {
    expect(formatDate('2022-01-15')).toBe('Jan 15, 2022')
  })

  it('formats year-precision dates', () => {
    expect(formatDate('2022')).toBe('2022')
  })

  it('returns null for empty values', () => {
    expect(formatDate(null)).toBeNull()
    expect(formatDate('')).toBeNull()
    expect(formatDate(undefined)).toBeNull()
  })
})

describe('formatDateRange', () => {
  it('formats start to present', () => {
    expect(formatDateRange({ start: '2022-01', end: null, current: true })).toBe('Jan 2022 – Present')
  })

  it('formats start to end', () => {
    expect(formatDateRange({ start: '2020-03', end: '2022-05', current: false })).toBe(
      'Mar 2020 – May 2022',
    )
  })

  it('returns start only when no end', () => {
    expect(formatDateRange({ start: '2018', end: null, current: false })).toBe('2018')
  })

  it('returns present when only current', () => {
    expect(formatDateRange({ start: null, end: null, current: true })).toBe('Present')
  })

  it('returns null for empty', () => {
    expect(formatDateRange({ start: null, end: null, current: false })).toBeNull()
  })
})

describe('fieldDisplayValue', () => {
  it('returns string values as-is', () => {
    expect(fieldDisplayValue(makeField({ value: 'hello' }))).toBe('hello')
  })

  it('returns numbers as strings', () => {
    expect(fieldDisplayValue(makeField({ value: 42 }))).toBe('42')
  })

  it('joins list values with commas', () => {
    expect(fieldDisplayValue(makeField({ value: ['a', 'b', 'c'] }))).toBe('a, b, c')
  })

  it('extracts readable name from object', () => {
    expect(
      fieldDisplayValue(makeField({ value: { name: 'Python', raw: 'python' } })),
    ).toBe('Python')
  })

  it('returns empty string for null', () => {
    expect(fieldDisplayValue(makeField({ value: null }))).toBe('')
  })
})

describe('skillName', () => {
  it('extracts name from skill object', () => {
    expect(skillName(makeField({ value: { name: 'React' } }))).toBe('React')
  })

  it('falls back to label', () => {
    expect(skillName(makeField({ value: {}, label: 'My Skill' }))).toBe('My Skill')
  })
})

describe('isTechnicalMetadata', () => {
  it('identifies rawText', () => {
    expect(isTechnicalMetadata(makeField({ key: 'rawText' }))).toBe(true)
  })

  it('identifies redactedText', () => {
    expect(isTechnicalMetadata(makeField({ key: 'redactedText' }))).toBe(true)
  })

  it('identifies headshot', () => {
    expect(isTechnicalMetadata(makeField({ key: 'headshot' }))).toBe(true)
  })

  it('identifies occupation', () => {
    expect(isTechnicalMetadata(makeField({ key: 'occupation' }))).toBe(true)
  })

  it('identifies unknown_ fields', () => {
    expect(isTechnicalMetadata(makeField({ key: 'unknown_foo' }))).toBe(true)
  })

  it('identifies location_ fields', () => {
    expect(isTechnicalMetadata(makeField({ key: 'location_city' }))).toBe(true)
  })

  it('returns false for normal fields', () => {
    expect(isTechnicalMetadata(makeField({ key: 'full_name' }))).toBe(false)
  })
})

describe('isComplexObject', () => {
  it('identifies object values', () => {
    expect(
      isComplexObject(makeField({ value_type: 'object', value: { a: 1 } })),
    ).toBe(true)
  })

  it('returns false for strings', () => {
    expect(isComplexObject(makeField({ value_type: 'string', value: 'hello' }))).toBe(
      false,
    )
  })
})

describe('countWarnings', () => {
  it('counts section and entry warnings', () => {
    const sections: ReviewSection[] = [
      {
        id: 's1',
        key: 'personal_info',
        label: 'Personal information',
        selected: true,
        entries: [
          {
            id: 'e1',
            selected: true,
            label: 'Profile',
            fields: [],
            warnings: [{ code: 'w1', message: 'Entry warning', path: null }],
            confidence: null,
            source_path: 'data',
            source_data: null,
          },
        ],
        warnings: [{ code: 's1', message: 'Section warning', path: 'data' }],
        confidence: null,
        source_path: 'data',
        raw_source_data: null,
      },
    ]
    expect(countWarnings(sections)).toBe(2)
  })
})

describe('collectFieldWarnings', () => {
  it('collects field-level warnings', () => {
    const sections: ReviewSection[] = [
      {
        id: 's1',
        key: 'personal_info',
        label: 'Personal information',
        selected: true,
        entries: [
          {
            id: 'e1',
            selected: true,
            label: 'Profile',
            fields: [
              {
                id: 'f1',
                key: 'email',
                label: 'Email',
                value: 'bad-email',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: 'Invalid email format',
                original_value: 'bad-email',
                source_path: 'data.emails[0]',
              },
            ],
            warnings: [],
            confidence: null,
            source_path: 'data',
            source_data: null,
          },
        ],
        warnings: [],
        confidence: null,
        source_path: 'data',
        raw_source_data: null,
      },
    ]
    const warnings = collectFieldWarnings(sections)
    expect(warnings).toHaveLength(1)
    expect(warnings[0].message).toBe('Invalid email format')
    expect(warnings[0].fieldId).toBe('f1')
  })
})

describe('findField', () => {
  it('finds a field by ID across sections', () => {
    const sections: ReviewSection[] = [
      {
        id: 's1',
        key: 'personal_info',
        label: 'Personal information',
        selected: true,
        entries: [
          {
            id: 'e1',
            selected: true,
            label: 'Profile',
            fields: [
              {
                id: 'f1',
                key: 'email',
                label: 'Email',
                value: 'test@example.com',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: 'test@example.com',
                source_path: 'data.emails[0]',
              },
            ],
            warnings: [],
            confidence: null,
            source_path: 'data',
            source_data: null,
          },
        ],
        warnings: [],
        confidence: null,
        source_path: 'data',
        raw_source_data: null,
      },
    ]
    const result = findField(sections, 'f1')
    expect(result).not.toBeNull()
    expect(result!.field.key).toBe('email')
    expect(result!.section.id).toBe('s1')
    expect(result!.entry.id).toBe('e1')
  })

  it('returns null for missing field', () => {
    const sections: ReviewSection[] = []
    expect(findField(sections, 'nonexistent')).toBeNull()
  })
})
