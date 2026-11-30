import {
  isSafeHref,
  type HeaderLink,
  type ResumeDocument,
  type RichTextNode,
  type Shape,
} from './schema';
import { hasRichTextContent } from './richtext';

export interface HeaderViewData {
  fullName: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  links: HeaderLink[];
}

export interface NormalizedEntry {
  id: string;
  title: string;
  subtitle?: string;
  location?: string;
  dateStr: string;
  body?: RichTextNode;
}

export interface NormalizedGroup {
  id: string;
  label: string;
  values: string[];
}

export interface NormalizedSection {
  id: string;
  title: string;
  shape: Exclude<Shape, 'header'>;
  body?: RichTextNode;
  entries?: NormalizedEntry[];
  bullets?: RichTextNode[];
  groups?: NormalizedGroup[];
}

/** Returns null when no visible header section exists; empty optional fields are omitted. */
export function getHeaderData(document: ResumeDocument): HeaderViewData | null {
  const section = document.sections.find((candidate) => candidate.shape === 'header');
  if (!section || section.shape !== 'header' || !section.visible) return null;

  const data = section.data;
  return {
    fullName: data.fullName,
    headline: data.headline?.trim() || undefined,
    email: data.email?.trim() || undefined,
    phone: data.phone?.trim() || undefined,
    location: data.location?.trim() || undefined,
    links: data.links.filter((link) => isSafeHref(link.url)),
  };
}

export function formatDateRange(range?: {
  start?: string | null;
  end?: string | null;
  current?: boolean;
} | null): string {
  if (!range) return '';
  const start = range.start?.trim() || '';
  const end = range.current ? 'Present' : range.end?.trim() || '';
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

/** Visible, non-empty sections only. Hidden sections and empty optional fields never render. */
export function getNormalizedSections(document: ResumeDocument): NormalizedSection[] {
  const result: NormalizedSection[] = [];

  for (const section of document.sections) {
    if (!section.visible || section.shape === 'header') continue;

    if (section.shape === 'richtext') {
      if (hasRichTextContent(section.data.body)) {
        result.push({
          id: section.id,
          title: section.title,
          shape: 'richtext',
          body: section.data.body,
        });
      }
      continue;
    }

    if (section.shape === 'entries') {
      const entries = section.data.items
        .filter((item) => {
          const hasMeta = Boolean(
            item.title.trim() ||
              item.subtitle?.trim() ||
              item.location?.trim() ||
              formatDateRange(item.dateRange),
          );
          return hasMeta || hasRichTextContent(item.body);
        })
        .map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.subtitle?.trim() || undefined,
          location: item.location?.trim() || undefined,
          dateStr: formatDateRange(item.dateRange),
          body: hasRichTextContent(item.body) ? item.body : undefined,
        }));
      if (entries.length > 0) {
        result.push({ id: section.id, title: section.title, shape: 'entries', entries });
      }
      continue;
    }

    if (section.shape === 'bullets') {
      const bullets = section.data.items
        .map((item) => item.text)
        .filter((text) => hasRichTextContent(text));
      if (bullets.length > 0) {
        result.push({ id: section.id, title: section.title, shape: 'bullets', bullets });
      }
      continue;
    }

    const groups = section.data.groups
      .map((group) => ({
        id: group.id,
        label: group.label.trim(),
        values: group.values.map((value) => value.trim()).filter(Boolean),
      }))
      .filter((group) => group.label.length > 0 && group.values.length > 0);
    if (groups.length > 0) {
      result.push({ id: section.id, title: section.title, shape: 'grouped', groups });
    }
  }

  return result;
}

export function resolveFontSizeClass(fontSize: number): string {
  if (fontSize <= 9) return 'text-[11.5px] leading-relaxed';
  if (fontSize >= 12) return 'text-[13.5px] leading-relaxed';
  return 'text-[12.5px] leading-relaxed';
}
