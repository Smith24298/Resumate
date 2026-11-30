import { describe, expect, it } from 'vitest';
import {
  getValidatedDocument,
  getValidatedSection,
  validateDocument,
  validateSection,
} from '../validation';
import { sampleResumeDocument } from '../sample';
import type { ResumeDocument } from '../schema';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe('validateSection', () => {
  it('requires a name and a valid email in the header', () => {
    const header = clone(sampleResumeDocument.sections[0]);
    if (header.shape !== 'header') throw new Error('Expected header section');

    header.data.fullName = '  ';
    header.data.email = 'not-an-email';
    header.data.links[0].url = 'javascript:alert(1)';

    const errors = validateSection(header);
    expect(errors.fullName).toBe('Full name is required');
    expect(errors.email).toBe('Enter a valid email address');
    expect(errors['links.link-linkedin.url']).toContain('valid');
  });

  it('rejects an end date before the start date but allows current roles', () => {
    const section = clone(sampleResumeDocument.sections[2]);
    if (section.shape !== 'entries') throw new Error('Expected entries section');

    section.data.items[1].dateRange = { start: '2024', end: '2020', current: false };
    expect(validateSection(section)['items.exp-2.end']).toContain('End date');

    section.data.items[1].dateRange = { start: '2024', end: null, current: true };
    expect(validateSection(section)['items.exp-2.end']).toBeUndefined();
  });
});

describe('validated JSON helpers', () => {
  it('accepts the sample document', () => {
    expect(getValidatedDocument(sampleResumeDocument)).not.toBeNull();
    expect(getValidatedSection(sampleResumeDocument.sections[0])).not.toBeNull();
  });

  it('rejects documents with field-level errors', () => {
    const invalid = clone(sampleResumeDocument);
    const header = invalid.sections[0];
    if (header.shape !== 'header') throw new Error('Expected header section');
    header.data.email = 'invalid';

    expect(validateDocument(invalid)[header.id]).toBeDefined();
    expect(getValidatedDocument(invalid)).toBeNull();
  });

  it('rejects documents containing disallowed rich-text nodes', () => {
    const invalid = clone(sampleResumeDocument) as ResumeDocument & {
      sections: Array<{ data: { body?: unknown } }>;
    };
    invalid.sections[1].data.body = {
      type: 'heading',
      content: [{ type: 'text', text: 'Not allowed' }],
    };

    expect(getValidatedDocument(invalid)).toBeNull();
  });
});
