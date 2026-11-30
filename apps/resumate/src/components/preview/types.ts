import type { ResumeDocument, TemplateOptions } from '../../model/document';

export interface TemplateProps {
  document: ResumeDocument;
  options: TemplateOptions;
}

export type PreviewMode = 'preview' | 'latex';

export const MARGIN_CLASSES = {
  compact: 'p-6 sm:p-8',
  normal: 'p-8 sm:p-12',
  wide: 'p-10 sm:p-16',
} as const;

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
