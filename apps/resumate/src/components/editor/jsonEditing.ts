export const JSON_INDENT = '  '

export interface TextSelection {
  start: number
  end: number
}

export interface TextEdit extends TextSelection {
  value: string
}

export type JsonFormatResult =
  | { ok: true; value: string }
  | { ok: false; error: unknown }

/** Formatting is intentionally a no-op for incomplete or invalid JSON. */
export function formatJsonText(text: string): JsonFormatResult {
  try {
    return { ok: true, value: JSON.stringify(JSON.parse(text), null, 2) }
  } catch (error) {
    return { ok: false, error }
  }
}

export function lineStartIndex(text: string, index: number): number {
  const bounded = Math.max(0, Math.min(index, text.length))
  return text.lastIndexOf('\n', bounded - 1) + 1
}

export function lineEndIndex(text: string, index: number): number {
  const bounded = Math.max(0, Math.min(index, text.length))
  const nextBreak = text.indexOf('\n', bounded)
  return nextBreak === -1 ? text.length : nextBreak
}

function selectedLineBounds(text: string, start: number, end: number): TextSelection {
  const rangeStart = lineStartIndex(text, start)
  // If the selection ends exactly at the start of a line, do not include that
  // next line in a multi-line indent/outdent operation.
  const endAnchor = end > start && text[end - 1] === '\n' ? end - 1 : end
  const rangeEnd = lineEndIndex(text, endAnchor)
  return { start: rangeStart, end: rangeEnd }
}

function mapLines(
  text: string,
  range: TextSelection,
  transform: (line: string, index: number) => string,
): TextEdit {
  const lines = text.slice(range.start, range.end).split('\n')
  const transformed = lines.map(transform).join('\n')
  const value = `${text.slice(0, range.start)}${transformed}${text.slice(range.end)}`
  return { value, start: range.start, end: range.start + transformed.length }
}

/** Indent every selected line (or the current line) by two spaces. */
export function indentSelection(text: string, start: number, end: number): TextEdit {
  const bounds = selectedLineBounds(text, start, end)
  const collapsed = start === end
  const edit = mapLines(text, bounds, (line) => `${JSON_INDENT}${line}`)

  if (!collapsed) return edit
  return {
    ...edit,
    start: Math.min(start + JSON_INDENT.length, edit.value.length),
    end: Math.min(end + JSON_INDENT.length, edit.value.length),
  }
}

/** Remove up to one tab or two leading spaces from every selected line. */
export function outdentSelection(text: string, start: number, end: number): TextEdit {
  const bounds = selectedLineBounds(text, start, end)
  const collapsed = start === end
  let removedFromFirstLine = 0

  const edit = mapLines(text, bounds, (line, index) => {
    const match = /^(\t| {1,2})/.exec(line)
    if (!match) return line
    if (index === 0) removedFromFirstLine = match[0].length
    return line.slice(match[0].length)
  })

  if (!collapsed) return edit
  return {
    ...edit,
    start: Math.max(bounds.start, start - removedFromFirstLine),
    end: Math.max(bounds.start, end - removedFromFirstLine),
  }
}

/** Enter inserts a newline that follows the current block's indentation. */
export function enterWithIndent(text: string, start: number, end: number): TextEdit {
  const currentLineStart = lineStartIndex(text, start)
  const currentLine = text.slice(currentLineStart, start)
  const indentation = /^[\t ]*/.exec(currentLine)?.[0] ?? ''
  const previous = text[start - 1]
  const next = start === end ? text[end] : undefined

  let insertion = `\n${indentation}`
  let caretOffset = insertion.length

  if ((previous === '{' || previous === '[') && next === (previous === '{' ? '}' : ']')) {
    insertion = `\n${indentation}${JSON_INDENT}\n${indentation}`
    caretOffset = 1 + indentation.length + JSON_INDENT.length
  } else if (previous === '{' || previous === '[') {
    insertion = `\n${indentation}${JSON_INDENT}`
    caretOffset = insertion.length
  }

  const value = `${text.slice(0, start)}${insertion}${text.slice(end)}`
  const caret = start + caretOffset
  return { value, start: caret, end: caret }
}

/** True when the caret sits between an unescaped pair of JSON double quotes. */
export function isInsideJsonString(text: string, index: number): boolean {
  let inside = false
  let escaped = false

  for (let position = 0; position < Math.min(index, text.length); position += 1) {
    const character = text[position]
    if (escaped) {
      escaped = false
      continue
    }
    if (character === '\\') {
      escaped = true
      continue
    }
    if (character === '"') inside = !inside
  }

  return inside
}

export interface PairInsertion extends TextEdit {
  /** True when the caret was moved over a closing character already present. */
  skipped?: boolean
}

export function caretPositionAfterFormat(
  original: string,
  caret: number,
  formatted: string,
): number {
  const safeCaret = Math.max(0, Math.min(caret, original.length))
  // Map by non-whitespace characters so the caret stays next to the same token
  // even though formatting inserts line breaks and indentation around it.
  const tokensBeforeCaret = original
    .slice(0, safeCaret)
    .replace(/\s/g, '').length

  if (tokensBeforeCaret === 0) return 0

  let seen = 0
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\s/.test(formatted[index])) continue
    seen += 1
    if (seen === tokensBeforeCaret) return index + 1
  }

  return formatted.length
}

/**
 * Implements bracket/quote pairing for a single typed character. Returns null
 * when the browser should handle the key normally.
 */
export function pairInsertion(
  text: string,
  start: number,
  end: number,
  character: string,
): PairInsertion | null {
  const insideString = isInsideJsonString(text, start)

  if (character === '"') {
    if (start !== end) {
      const selected = text.slice(start, end)
      const value = `${text.slice(0, start)}"${selected}"${text.slice(end)}`
      return { value, start: start + 1, end: end + 1 }
    }
    if (text[start] === '"') {
      return { value: text, start: start + 1, end: start + 1, skipped: true }
    }
    if (!insideString) {
      const value = `${text.slice(0, start)}""${text.slice(end)}`
      return { value, start: start + 1, end: start + 1 }
    }
    return null
  }

  if (character === '}' || character === ']') {
    if (!insideString && start === end && text[start] === character) {
      return { value: text, start: start + 1, end: start + 1, skipped: true }
    }
    return null
  }

  const closing = character === '{' ? '}' : character === '[' ? ']' : null
  if (!closing || insideString) return null

  if (start !== end) {
    const selected = text.slice(start, end)
    const value = `${text.slice(0, start)}${character}${selected}${closing}${text.slice(end)}`
    return { value, start: start + 1, end: end + 1 }
  }

  const value = `${text.slice(0, start)}${character}${closing}${text.slice(end)}`
  return { value, start: start + 1, end: start + 1 }
}
