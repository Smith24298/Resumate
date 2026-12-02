import { SectionSchema, type Section } from './schema';
import { validateSection } from './validation';

export interface SectionJsonIssue {
  path: string;
  message: string;
  /** One-based location for syntax errors when the runtime provides it. */
  line?: number;
  column?: number;
}

export type SectionJsonParseResult =
  | {
      ok: true;
      /** Structurally valid section. Field-level issues are reported separately. */
      section: Section;
      fieldIssues: SectionJsonIssue[];
    }
  | {
      ok: false;
      errorKind: 'syntax' | 'schema';
      message: string;
      issues: SectionJsonIssue[];
    };

interface RecordValue {
  [key: string]: unknown;
}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Canonical text representation shared by the form and JSON editors. */
export function serializeSectionJson(section: Section): string {
  return JSON.stringify(section, null, 2);
}

function pathFromZod(path: readonly PropertyKey[]): string {
  return path.length > 0 ? path.map(String).join('.') : '_root';
}

function syntaxMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return 'The section JSON is not valid JSON.';
}

function positionToLocation(text: string, position: number): { line: number; column: number } {
  const bounded = Math.max(0, Math.min(position, text.length));
  const before = text.slice(0, bounded);
  const lastBreak = before.lastIndexOf('\n');
  return {
    line: before.split('\n').length,
    column: bounded - lastBreak,
  };
}

interface JsonScanFailure {
  jsonErrorIndex: number;
}

const NUMBER_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/;

/**
 * Minimal JSON scanner used only to locate syntax errors. V8 omits a position
 * from some parse failures (for example a stray closing brace), so this gives
 * the editor a reliable fallback for the first invalid character.
 */
export function findJsonSyntaxErrorIndex(text: string): number | null {
  let index = 0;

  const fail = (at: number): never => {
    throw { jsonErrorIndex: Math.max(0, Math.min(at, text.length)) } satisfies JsonScanFailure;
  };

  const skipWhitespace = () => {
    while (index < text.length && /\s/.test(text[index])) index += 1;
  };

  const parseString = () => {
    if (text[index] !== '"') fail(index);
    index += 1;
    while (index < text.length) {
      const character = text[index];
      index += 1;
      if (character === '"') return;
      if (character === '\\') {
        if (index >= text.length) fail(index);
        const escape = text[index];
        index += 1;
        if (escape === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(index, index + 4))) fail(index);
          index += 4;
        } else if (!'"\\/bfnrt'.includes(escape)) {
          fail(index - 1);
        }
      } else if (character.charCodeAt(0) < 0x20) {
        fail(index - 1);
      }
    }
    fail(index);
  };

  const parseValue = (): void => {
    skipWhitespace();
    if (index >= text.length) fail(index);
    const character = text[index];

    if (character === '{') {
      index += 1;
      skipWhitespace();
      if (text[index] === '}') {
        index += 1;
        return;
      }
      while (index < text.length) {
        skipWhitespace();
        if (text[index] !== '"') fail(index);
        parseString();
        skipWhitespace();
        if (text[index] !== ':') fail(index);
        index += 1;
        parseValue();
        skipWhitespace();
        if (text[index] === ',') {
          index += 1;
          continue;
        }
        if (text[index] === '}') {
          index += 1;
          return;
        }
        fail(index);
      }
      fail(index);
    }

    if (character === '[') {
      index += 1;
      skipWhitespace();
      if (text[index] === ']') {
        index += 1;
        return;
      }
      while (index < text.length) {
        parseValue();
        skipWhitespace();
        if (text[index] === ',') {
          index += 1;
          continue;
        }
        if (text[index] === ']') {
          index += 1;
          return;
        }
        fail(index);
      }
      fail(index);
    }

    if (character === '"') {
      parseString();
      return;
    }

    for (const literal of ['true', 'false', 'null']) {
      if (text.startsWith(literal, index)) {
        index += literal.length;
        return;
      }
    }

    const number = NUMBER_PATTERN.exec(text.slice(index));
    if (number) {
      index += number[0].length;
      return;
    }

    fail(index);
  };

  try {
    parseValue();
    skipWhitespace();
    if (index < text.length) fail(index);
    return null;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'jsonErrorIndex' in error) {
      return (error as JsonScanFailure).jsonErrorIndex;
    }
    return null;
  }
}

/** Extracts a 1-based line/column from the runtime's JSON.parse message. */
export function locateJsonSyntaxError(
  message: string,
  text: string,
): { line: number; column: number } {
  const lineColumn = /line\s+(\d+)\s+(?:and\s+)?column\s+(\d+)/i.exec(message);
  if (lineColumn) {
    return { line: Number(lineColumn[1]), column: Number(lineColumn[2]) };
  }

  const position = /(?:at|near)\s+position\s+(\d+)/i.exec(message);
  if (position) return positionToLocation(text, Number(position[1]));

  const scanned = findJsonSyntaxErrorIndex(text);
  if (scanned !== null) return positionToLocation(text, scanned);

  return { line: 1, column: 1 };
}

/**
 * Parses one section's JSON without mutating the document. A syntax or schema
 * failure means the caller must keep the last valid document. Field-level issues
 * (for example a missing email) are returned on a successful parse so the editor
 * can apply the section while showing actionable feedback, matching form mode.
 */
export function parseSectionJson(text: string): SectionJsonParseResult {
  if (!text.trim()) {
    return {
      ok: false,
      errorKind: 'syntax',
      message: 'Enter a section JSON object.',
      issues: [{ path: 'JSON', message: 'The JSON editor is empty.', line: 1, column: 1 }],
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const message = syntaxMessage(error);
    const location = locateJsonSyntaxError(message, text);
    return {
      ok: false,
      errorKind: 'syntax',
      message,
      issues: [{ path: 'JSON', message, ...location }],
    };
  }

  if (!isRecord(raw)) {
    return {
      ok: false,
      errorKind: 'schema',
      message: 'The section JSON must be an object.',
      issues: [{ path: '_root', message: 'Expected a JSON object.' }],
    };
  }

  const parsed = SectionSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errorKind: 'schema',
      message: 'The JSON is valid but does not match the resume schema.',
      issues: parsed.error.issues.map((issue) => ({
        path: pathFromZod(issue.path),
        message: issue.message,
      })),
    };
  }

  const fieldIssues = Object.entries(validateSection(parsed.data)).map(([path, message]) => ({
    path,
    message,
  }));

  return { ok: true, section: parsed.data, fieldIssues };
}
