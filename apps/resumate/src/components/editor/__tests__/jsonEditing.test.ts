import { describe, expect, it } from 'vitest'
import {
  caretPositionAfterFormat,
  enterWithIndent,
  formatJsonText,
  indentSelection,
  isInsideJsonString,
  outdentSelection,
  pairInsertion,
} from '../jsonEditing'

function formatOrThrow(text: string): string {
  const result = formatJsonText(text)
  if (!result.ok) throw new Error('Expected formattable JSON')
  return result.value
}

describe('formatJsonText', () => {
  it('formats deeply nested objects and arrays with two-space indentation', () => {
    const source =
      '{"profile":{"name":"Ada","skills":[{"name":"TypeScript","years":8},{"name":"Go","years":3}]},"active":true}'

    const formatted = formatOrThrow(source)

    expect(formatted).toContain('\n  "profile": {')
    expect(formatted).toContain('\n    "skills": [')
    expect(formatted).toContain('\n      {')
    expect(formatted).not.toContain('{"profile"')
    expect(JSON.parse(formatted)).toEqual(JSON.parse(source))
  })

  it('preserves strings, numbers, booleans, null, and data types exactly', () => {
    const source =
      '{"text":"line\\nbreak \\"quoted\\"","int":42,"float":-3.5,"exponent":1.2e3,"yes":true,"no":false,"empty":null,"items":[1,"two",false,null]}'
    const before = JSON.parse(source)

    const formatted = formatOrThrow(source)

    expect(JSON.parse(formatted)).toEqual(before)
    expect(typeof JSON.parse(formatted).int).toBe('number')
    expect(JSON.parse(formatted).text).toBe('line\nbreak "quoted"')
  })

  it('removes unnecessary whitespace while keeping valid spacing', () => {
    const formatted = formatOrThrow('  {  "a"  :  1 ,  "b" : [ 1 , 2 ]  }  ')

    expect(formatted).toBe('{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}')
  })

  it('refuses incomplete or invalid JSON without changing it', () => {
    expect(formatJsonText('{ "id": ').ok).toBe(false)
    expect(formatJsonText('{ "a": }').ok).toBe(false)
    expect(formatJsonText('[1, 2,]').ok).toBe(false)
    expect(formatJsonText('').ok).toBe(false)
  })
})

describe('indentSelection and outdentSelection', () => {
  it('indents the current line and keeps the caret relative to the text', () => {
    const edit = indentSelection('{\n  "a": 1\n}', 5, 5)

    expect(edit.value).toBe('{\n    "a": 1\n}')
    expect(edit.start).toBe(7)
    expect(edit.end).toBe(7)
  })

  it('indents every selected line and outdents them back', () => {
    const source = '{\n"a": 1,\n"b": 2\n}'
    const indented = indentSelection(source, 0, source.length)

    expect(indented.value).toBe('  {\n  "a": 1,\n  "b": 2\n  }')
    const outdented = outdentSelection(indented.value, indented.start, indented.end)
    expect(outdented.value).toBe(source)
  })

  it('does not include the next line when the selection ends at a line break', () => {
    const source = 'a\nb\nc'
    const edit = indentSelection(source, 0, 2)

    expect(edit.value).toBe('  a\nb\nc')
  })

  it('outdents a tab or up to two leading spaces on the current line', () => {
    expect(outdentSelection('\t"a": 1', 3, 3).value).toBe('"a": 1')
    expect(outdentSelection('    "a": 1', 5, 5).value).toBe('  "a": 1')
    expect(outdentSelection('"a": 1', 2, 2).value).toBe('"a": 1')
  })
})

describe('enterWithIndent', () => {
  it('keeps the current indentation on a normal new line', () => {
    const edit = enterWithIndent('  "a": 1', 8, 8)

    expect(edit.value).toBe('  "a": 1\n  ')
    expect(edit.start).toBe(11)
  })

  it('adds a level of indentation after an opening brace', () => {
    const edit = enterWithIndent('{\n  "a": {', 10, 10)

    expect(edit.value).toBe('{\n  "a": {\n    ')
    expect(edit.start).toBe(15)
  })

  it('places the caret between an empty brace pair', () => {
    const edit = enterWithIndent('{}', 1, 1)

    expect(edit.value).toBe('{\n  \n}')
    expect(edit.start).toBe(4)
  })

  it('places the caret between an empty bracket pair', () => {
    const edit = enterWithIndent('[]', 1, 1)

    expect(edit.value).toBe('[\n  \n]')
    expect(edit.start).toBe(4)
  })
})

describe('pairInsertion', () => {
  it('pairs braces and brackets and places the caret inside', () => {
    expect(pairInsertion('', 0, 0, '{')).toMatchObject({ value: '{}', start: 1, end: 1 })
    expect(pairInsertion('', 0, 0, '[')).toMatchObject({ value: '[]', start: 1, end: 1 })
  })

  it('wraps a selection in braces', () => {
    expect(pairInsertion('1', 0, 1, '{')).toMatchObject({
      value: '{1}',
      start: 1,
      end: 2,
    })
  })

  it('pairs quotes and wraps a selected value', () => {
    expect(pairInsertion('', 0, 0, '"')).toMatchObject({ value: '""', start: 1, end: 1 })
    expect(pairInsertion('value', 0, 5, '"')).toMatchObject({
      value: '"value"',
      start: 1,
      end: 6,
    })
  })

  it('skips over an existing closing character instead of duplicating it', () => {
    expect(pairInsertion('{}', 1, 1, '}')).toMatchObject({
      value: '{}',
      start: 2,
      end: 2,
      skipped: true,
    })
    expect(pairInsertion('""', 1, 1, '"')).toMatchObject({
      value: '""',
      start: 2,
      end: 2,
      skipped: true,
    })
  })

  it('does not pair inside a JSON string', () => {
    expect(pairInsertion('"text"', 5, 5, '{')).toBeNull()
    expect(pairInsertion('"text"', 4, 4, '"')).toBeNull()
  })

  it('does not skip a closing bracket while inside a string', () => {
    expect(pairInsertion('"}"', 2, 2, '}')).toBeNull()
  })
})

describe('string awareness and caret mapping', () => {
  it('detects whether an index sits inside an unescaped JSON string', () => {
    const text = '"a \\"quoted\\" value"'
    expect(isInsideJsonString(text, 0)).toBe(false)
    expect(isInsideJsonString(text, 3)).toBe(true)
    expect(isInsideJsonString(text, text.length)).toBe(false)
  })

  it('keeps the caret next to the same token after formatting', () => {
    const original = '{"a":1}'
    const formatted = '{\n  "a": 1\n}'
    expect(caretPositionAfterFormat(original, 0, formatted)).toBe(0)
    expect(caretPositionAfterFormat(original, 5, formatted)).toBe(8)
    expect(caretPositionAfterFormat(original, original.length, formatted)).toBe(
      formatted.length,
    )

    const multiline = '{\n"a":1,\n"b":2\n}'
    const multilineFormatted = '{\n  "a": 1,\n  "b": 2\n}'
    expect(caretPositionAfterFormat(multiline, 8, multilineFormatted)).toBe(11)
  })
})
