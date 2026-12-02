import { describe, it, expect } from 'vitest';
import {
  RichTextNodeSchema,
  DocumentSchema,
  SectionSchema,
  DateRangeSchema,
  MarkSchema,
} from '../schema';
import { sampleResumeDocument } from '../sample';

describe('RichTextNodeSchema and MarkSchema', () => {
  it('accepts valid rich text nodes with allowed node types and marks', () => {
    const validDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Hello world',
              marks: [
                { type: 'bold' },
                { type: 'italic' },
                { type: 'underline' },
                { type: 'link', attrs: { href: 'https://example.com' } },
                { type: 'link', attrs: { href: 'mailto:test@example.com' } },
              ],
            },
          ],
        },
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Bullet point' }],
                },
              ],
            },
          ],
        },
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Step 1' }],
                },
              ],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [{ type: 'hardBreak' }],
        },
      ],
    };

    const parsed = RichTextNodeSchema.safeParse(validDoc);
    expect(parsed.success).toBe(true);
  });

  it('rejects disallowed rich text node types (heading, image, table, codeBlock, raw html)', () => {
    expect(RichTextNodeSchema.safeParse({ type: 'heading', content: [] }).success).toBe(false);
    expect(RichTextNodeSchema.safeParse({ type: 'image', attrs: { src: 'img.png' } }).success).toBe(false);
    expect(RichTextNodeSchema.safeParse({ type: 'table', content: [] }).success).toBe(false);
    expect(RichTextNodeSchema.safeParse({ type: 'codeBlock', content: [] }).success).toBe(false);
    expect(RichTextNodeSchema.safeParse({ type: 'rawHtml', content: [] }).success).toBe(false);
    expect(RichTextNodeSchema.safeParse({ type: 'blockquote', content: [] }).success).toBe(false);
  });

  it('rejects disallowed marks (strike, code, highlight)', () => {
    expect(
      RichTextNodeSchema.safeParse({
        type: 'text',
        text: 'test',
        marks: [{ type: 'strike' }],
      }).success
    ).toBe(false);

    expect(
      RichTextNodeSchema.safeParse({
        type: 'text',
        text: 'test',
        marks: [{ type: 'code' }],
      }).success
    ).toBe(false);

    expect(
      RichTextNodeSchema.safeParse({
        type: 'text',
        text: 'test',
        marks: [{ type: 'highlight' }],
      }).success
    ).toBe(false);
  });

  it('rejects link marks with invalid or unsafe href protocols', () => {
    // javascript: alert
    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: { href: 'javascript:alert(1)' },
      }).success
    ).toBe(false);

    // data:
    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: { href: 'data:text/html,<script>alert(1)</script>' },
      }).success
    ).toBe(false);

    // missing attrs
    expect(
      MarkSchema.safeParse({
        type: 'link',
      }).success
    ).toBe(false);

    // missing href
    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: {},
      }).success
    ).toBe(false);

    // valid http, https, mailto
    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: { href: 'http://example.com' },
      }).success
    ).toBe(true);

    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: { href: 'https://example.com/test' },
      }).success
    ).toBe(true);

    expect(
      MarkSchema.safeParse({
        type: 'link',
        attrs: { href: 'mailto:contact@resumate.io' },
      }).success
    ).toBe(true);
  });
});

describe('DateRangeSchema', () => {
  it('validates proper date range objects', () => {
    expect(
      DateRangeSchema.safeParse({ start: '2020', end: '2024', current: false }).success
    ).toBe(true);
    expect(
      DateRangeSchema.safeParse({ start: '2024', end: null, current: true }).success
    ).toBe(true);
    expect(
      DateRangeSchema.safeParse({ start: null, end: null, current: false }).success
    ).toBe(true);
  });

  it('rejects invalid types', () => {
    expect(DateRangeSchema.safeParse({ start: 123, end: '2024', current: false }).success).toBe(
      false
    );
  });
});

describe('SectionSchema Discriminated Union', () => {
  it('validates a header section', () => {
    const res = SectionSchema.safeParse({
      id: 'h-1',
      preset: 'personal-info',
      shape: 'header',
      title: 'Contact',
      visible: true,
      data: {
        fullName: 'Jane Doe',
        email: 'jane@example.com',
        links: [],
      },
    });
    expect(res.success).toBe(true);
  });

  it('rejects mismatch between shape and data structure', () => {
    const res = SectionSchema.safeParse({
      id: 's-1',
      preset: 'experience',
      shape: 'entries',
      title: 'Experience',
      visible: true,
      data: {
        // Provided grouped data instead of entries data
        groups: [{ id: 'g1', label: 'Tech', values: ['TS'] }],
      },
    });
    expect(res.success).toBe(false);
  });
});

describe('DocumentSchema & sampleResumeDocument', () => {
  it('validates sampleResumeDocument 100% cleanly', () => {
    const res = DocumentSchema.safeParse(sampleResumeDocument);
    expect(res.success).toBe(true);
    if (!res.success) {
      console.error(res.error);
    }
  });

  it('preserves unknown/custom fields instead of stripping them', () => {
    const document = {
      ...JSON.parse(JSON.stringify(sampleResumeDocument)),
      customDocumentField: 'keep me',
      meta: { title: 'Custom fields', authorNote: 'kept' },
    } as unknown

    const res = DocumentSchema.safeParse(document)
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.customDocumentField).toBe('keep me')
      expect(res.data.meta.authorNote).toBe('kept')
      expect(res.data.sections[0].customSectionField).toBeUndefined()
    }
  })

  it('validates document schema defaults', () => {
    const minimalDoc = {
      schemaVersion: 1 as const,
      meta: { title: 'Minimal Resume' },
      sections: [],
    };
    const res = DocumentSchema.safeParse(minimalDoc);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.template.id).toBe('classic');
      expect(res.data.template.options.fontSize).toBe(10);
      expect(res.data.template.options.margin).toBe('normal');
      expect(res.data.template.options.accent).toBe('#176F62');
    }
  });

  it('rejects invalid schemaVersion', () => {
    const invalidDoc = {
      schemaVersion: 2,
      meta: { title: 'Future Resume' },
      sections: [],
    };
    const res = DocumentSchema.safeParse(invalidDoc);
    expect(res.success).toBe(false);
  });
});
