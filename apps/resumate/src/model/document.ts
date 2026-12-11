export * from './schema';
export * from './presets';
export * from './richtext';
export * from './normalize';
export * from './validation';
export * from './sample';

export type {
  ResumeDocument,
  DocumentTemplate as TemplateConfig,
  TemplateOptions,
  Section as ResumeSection,
  HeaderData as ContactInfo,
  EntryItem as SectionEntry,
  GroupItem as GroupedItem,
  RichTextNode,
  Mark as RichTextMark,
} from './schema';

/** Template ids are registry slugs (plus legacy `classic`/`modern`). */
export type TemplateId = string
export type MarginOption = 'compact' | 'normal' | 'wide';
