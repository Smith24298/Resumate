// Field-level rules the Zod schema cannot express, plus the validity gate used
// by JSON/PDF export. Messages are keyed by section id (or field path for forms).
import {
  DocumentSchema,
  SectionSchema,
  isSafeHref,
  type EntryItem,
  type ResumeDocument,
  type Section,
} from './schema';

export type FieldErrors = Record<string, string>;
export type DocumentFieldErrors = Record<string, FieldErrors>;

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidDate(value: string): boolean {
  return Number.isFinite(Date.parse(value));
}

export function validateEntry(item: EntryItem, errors: FieldErrors = {}): FieldErrors {
  if (!item.title.trim()) {
    errors[`items.${item.id}.title`] = 'Title is required';
  }

  const range = item.dateRange;
  if (range && !range.current && range.start && range.end) {
    if (isValidDate(range.start) && isValidDate(range.end)) {
      if (Date.parse(range.end) < Date.parse(range.start)) {
        errors[`items.${item.id}.end`] = 'End date cannot be earlier than start date';
      }
    }
  }

  return errors;
}

/** Field-level rules that the schema cannot express as a simple type check. */
export function validateSection(section: Section): FieldErrors {
  const errors: FieldErrors = {};

  if (section.shape === 'header') {
    if (!section.data.fullName.trim()) errors.fullName = 'Full name is required';
    if (!section.data.email.trim()) errors.email = 'Email is required';
    else if (!isValidEmail(section.data.email)) errors.email = 'Enter a valid email address';
    ;(section.data.links ?? []).forEach((link) => {
      if (link.url.trim() && !isSafeHref(link.url)) {
        errors[`links.${link.id}.url`] = 'Enter a valid http://, https://, or mailto: URL';
      }
    });  }

  if (section.shape === 'entries') {
    section.data.items.forEach((item) => validateEntry(item, errors));
  }

  return errors;
}

/** Returns errors keyed by section id. Sections without errors are omitted. */
export function validateDocument(document: ResumeDocument): DocumentFieldErrors {
  const result: DocumentFieldErrors = {};
  for (const section of document.sections) {
    const errors = validateSection(section);
    if (Object.keys(errors).length > 0) result[section.id] = errors;
  }
  return result;
}

/** Parsed, field-valid document suitable for AI prompts or a future backend. */
export function getValidatedDocument(document: ResumeDocument): ResumeDocument | null {
  const parsed = DocumentSchema.safeParse(document);
  if (!parsed.success) return null;
  if (Object.keys(validateDocument(parsed.data)).length > 0) return null;
  return parsed.data;
}

/** Parsed, field-valid single section for the section-level JSON copy action. */
export function getValidatedSection(section: Section): Section | null {
  const parsed = SectionSchema.safeParse(section);
  if (!parsed.success) return null;
  return Object.keys(validateSection(parsed.data)).length > 0 ? null : parsed.data;
}
