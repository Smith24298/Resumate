import { describe, expect, it } from 'vitest'
import {
  locateJsonSyntaxError,
  parseSectionJson,
  serializeSectionJson,
} from '../sectionJson'
import { sampleResumeDocument } from '../sample'
import type { Section } from '../schema'

function headerSection(): Section {
  const section = sampleResumeDocument.sections.find((item) => item.shape === 'header')
  if (!section) throw new Error('Sample document needs a header section')
  return section
}

describe('parseSectionJson', () => {
  it('reports JSON syntax errors separately from schema errors', () => {
    const result = parseSectionJson('{ "id": ')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errorKind).toBe('syntax')
      expect(result.issues[0].path).toBe('JSON')
    }
  })

  it('reports a line and column for syntax errors', () => {
    const result = parseSectionJson('{\n  "a": 1\n  "b": 2\n}')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errorKind).toBe('syntax')
      expect(result.issues[0].line).toBe(3)
      expect(result.issues[0].column).toBe(3)
    }
  })

  it('reports a location when the runtime omits one from the error message', () => {
    expect(locateJsonSyntaxError('Unexpected end of JSON input', '{ "id": ')).toEqual({
      line: 1,
      column: 9,
    })
    expect(locateJsonSyntaxError("Unexpected token ']'", '[1,2,]')).toEqual({
      line: 1,
      column: 6,
    })
    expect(
      locateJsonSyntaxError("Unexpected token '}', ...", '{\n  "a": 1,\n  "b": \n}'),
    ).toEqual({ line: 4, column: 1 })
  })

  it('reports schema errors for valid JSON with the wrong shape', () => {
    const result = parseSectionJson(
      JSON.stringify({
        id: 'bad',
        preset: 'experience',
        shape: 'entries',
        title: 'Experience',
        data: { groups: [] },
      }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errorKind).toBe('schema')
      expect(result.issues.some((issue) => issue.path.includes('data'))).toBe(true)
    }
  })

  it('accepts a structurally valid section and returns field warnings', () => {
    const section = headerSection()
    const result = parseSectionJson(
      JSON.stringify({
        ...section,
        data: { ...section.data, email: 'not-an-email' },
      }),
    )

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.section.shape).toBe('header')
      expect(result.fieldIssues).toContainEqual({
        path: 'email',
        message: 'Enter a valid email address',
      })
    }
  })

  it('preserves unknown/custom fields supplied through JSON', () => {
    const section = headerSection()
    const result = parseSectionJson(
      JSON.stringify({
        ...section,
        customMetadata: { importedFrom: 'legacy', keep: true },
        data: { ...section.data, preferredPronouns: 'they/them' },
      }),
    )

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.section.customMetadata).toEqual({
        importedFrom: 'legacy',
        keep: true,
      })
      expect(result.section.data.preferredPronouns).toBe('they/them')
    }
  })

  it('round-trips a custom section through serialization', () => {
    const custom: Section = {
      id: 'custom-1',
      preset: 'custom',
      shape: 'bullets',
      title: 'Speaking',
      description: 'Conference talks',
      visible: true,
      data: {
        items: [
          {
            id: 'bullet-1',
            text: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'PlatformCon 2026' }],
                },
              ],
            },
          },
        ],
      },
    }

    const result = parseSectionJson(serializeSectionJson(custom))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.section).toEqual(custom)
  })
})
