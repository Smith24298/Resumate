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

export type TemplateId = 'classic' | 'modern';
export type MarginOption = 'compact' | 'normal' | 'wide';
