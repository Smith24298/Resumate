import { isSafeHref, RichTextNodeSchema, type Mark, type RichTextNode } from './schema';

const ALLOWED_NODE_TYPES = new Set([
  'doc',
  'paragraph',
  'text',
  'bulletList',
  'orderedList',
  'listItem',
  'hardBreak',
]);

/** Creates a minimal valid TipTap/ProseMirror document with one empty paragraph. */
export function createEmptyDoc(): RichTextNode {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

/** Converts plain text into a valid document, splitting blank lines into paragraphs. */
export function plainTextToRichText(text: string): RichTextNode {
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return createEmptyDoc();

  return {
    type: 'doc',
    content: paragraphs.map((paragraph) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: paragraph }],
    })),
  };
}

/** Recursively extracts plain text from a restricted rich-text tree. */
export function richTextToPlainText(node?: RichTextNode | null): string {
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';

  const children = (node.content ?? []).map(richTextToPlainText);
  if (node.type === 'doc') return children.filter(Boolean).join('\n\n').trim();
  if (node.type === 'listItem') return children.map((part) => part.trim()).filter(Boolean).join(' ');
  if (node.type === 'bulletList' || node.type === 'orderedList') {
    return children.filter(Boolean).join('\n');
  }
  return children.join('');
}

export function hasRichTextContent(node?: RichTextNode | null): boolean {
  return richTextToPlainText(node).trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeMark(value: unknown): Mark | null {
  if (!isRecord(value) || typeof value.type !== 'string') return null;
  if (value.type === 'bold' || value.type === 'italic' || value.type === 'underline') {
    return { type: value.type };
  }
  if (value.type === 'link' && isRecord(value.attrs) && typeof value.attrs.href === 'string') {
    const href = value.attrs.href.trim();
    return isSafeHref(href) ? { type: 'link', attrs: { href } } : null;
  }
  return null;
}

/**
 * Strips everything TipTap may emit outside the allow-list, then validates with Zod.
 * Returns null when the value cannot be represented by the restricted schema.
 */
export function sanitizeRichText(value: unknown): RichTextNode | null {
  function visit(input: unknown): RichTextNode | null {
    if (!isRecord(input) || typeof input.type !== 'string') return null;
    if (!ALLOWED_NODE_TYPES.has(input.type)) return null;

    const type = input.type as RichTextNode['type'];
    const node: RichTextNode = { type };

    if (type === 'text') {
      if (typeof input.text !== 'string') return null;
      node.text = input.text;
      if (Array.isArray(input.marks)) {
        const marks = input.marks
          .map(sanitizeMark)
          .filter((mark): mark is Mark => mark !== null);
        if (marks.length > 0) node.marks = marks;
      }
      return node;
    }

    if (type === 'hardBreak') return node;

    if (Array.isArray(input.attrs)) return null;
    if (isRecord(input.attrs) && type === 'orderedList') {
      node.attrs = input.attrs;
    }

    if (Array.isArray(input.content)) {
      const content = input.content
        .map(visit)
        .filter((child): child is RichTextNode => child !== null);
      if (content.length > 0) node.content = content;
    }

    return node;
  }

  const candidate = visit(value);
  if (!candidate) return null;
  return RichTextNodeSchema.safeParse(candidate).success ? candidate : null;
}
