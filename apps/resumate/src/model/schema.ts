/**
 * Canonical resume document schema (schemaVersion 1).
 *
 * Zod validates editor state and imports in the browser. The export pipeline
 * validates the same shape with Pydantic before generating LaTeX. Resume CRUD
 * routes only require a non-empty JSON object, so autosave can persist
 * in-progress documents; full validity gates export instead.
 */
import { z } from 'zod';

/** Only http, https and mailto links are allowed anywhere in the document. */
export function isSafeHref(value: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(value.trim()) && !/[\s{}]/.test(value.trim());
}

const SafeHrefSchema = z.string().refine(isSafeHref, {
  message: 'URL must start with http://, https://, or mailto:',
});

const SimpleMarkSchema = z
  .object({ type: z.enum(['bold', 'italic', 'underline']) })
  .strict();

const LinkMarkSchema = z
  .object({ type: z.literal('link'), attrs: z.object({ href: SafeHrefSchema }).strict() })
  .strict();

export const MarkSchema = z.discriminatedUnion('type', [
  SimpleMarkSchema,
  LinkMarkSchema,
]);
export type Mark = z.infer<typeof MarkSchema>;

export const RichTextNodeTypeEnum = z.enum([
  'doc',
  'paragraph',
  'text',
  'bulletList',
  'orderedList',
  'listItem',
  'hardBreak',
]);
export type RichTextNodeType = z.infer<typeof RichTextNodeTypeEnum>;

export interface RichTextNode {
  type: RichTextNodeType;
  text?: string;
  marks?: Mark[];
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
}

const RichTextNodeObjectSchema = z
  .object({
    type: RichTextNodeTypeEnum,
    text: z.string().optional(),
    marks: z.array(MarkSchema).optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(z.lazy(() => RichTextNodeSchema)).optional(),
  })
  .strict()
  .superRefine((node, ctx) => {
    if (node.type === 'text' && typeof node.text !== 'string') {
      ctx.addIssue({ code: 'custom', message: 'Text nodes require a text value' });
    }
    if (node.type === 'hardBreak' && (node.text !== undefined || node.content !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'Hard breaks cannot have text or content' });
    }
    if (
      ['doc', 'bulletList', 'orderedList'].includes(node.type) &&
      !Array.isArray(node.content)
    ) {
      ctx.addIssue({ code: 'custom', message: `${node.type} nodes require content` });
    }
  });

export const RichTextNodeSchema: z.ZodType<RichTextNode> = z.lazy(
  () => RichTextNodeObjectSchema,
);

/**
 * Section payloads are intentionally loose: the renderer only reads known
 * fields, but unknown/custom metadata supplied through the JSON editor must
 * survive loading, editing, and saving instead of being silently stripped.
 * Rich-text nodes and marks stay strict because they are rendered as markup.
 */
export const HeaderLinkSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    url: SafeHrefSchema,
  })
  .loose();
export type HeaderLink = z.infer<typeof HeaderLinkSchema>;

export const HeaderDataSchema = z
  .object({
    fullName: z.string(),
    headline: z.string().optional(),
    email: z.string(),
    phone: z.string().optional(),
    location: z.string().optional(),
    links: z.array(HeaderLinkSchema).default([]),
  })
  .loose();
export type HeaderData = z.infer<typeof HeaderDataSchema>;

export const RichTextDataSchema = z
  .object({ body: RichTextNodeSchema })
  .loose();
export type RichTextData = z.infer<typeof RichTextDataSchema>;

export const DateRangeSchema = z
  .object({
    start: z.string().nullable(),
    end: z.string().nullable(),
    current: z.boolean(),
  })
  .loose();
export type DateRange = z.infer<typeof DateRangeSchema>;

export const EntryItemSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    subtitle: z.string().optional(),
    location: z.string().optional(),
    dateRange: DateRangeSchema.optional(),
    body: RichTextNodeSchema.optional(),
  })
  .loose();
export type EntryItem = z.infer<typeof EntryItemSchema>;

export const EntriesDataSchema = z
  // No default: the collection key is what distinguishes an entries payload from
  // another shape's custom metadata, so a mismatch must fail schema validation.
  .object({ items: z.array(EntryItemSchema) })
  .loose();
export type EntriesData = z.infer<typeof EntriesDataSchema>;

export const BulletItemSchema = z
  .object({
    id: z.string(),
    text: RichTextNodeSchema,
  })
  .loose();
export type BulletItem = z.infer<typeof BulletItemSchema>;

export const BulletsDataSchema = z
  .object({ items: z.array(BulletItemSchema) })
  .loose();
export type BulletsData = z.infer<typeof BulletsDataSchema>;

export const GroupItemSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    values: z.array(z.string()).default([]),
  })
  .loose();
export type GroupItem = z.infer<typeof GroupItemSchema>;

export const GroupedDataSchema = z
  .object({ groups: z.array(GroupItemSchema) })
  .loose();
export type GroupedData = z.infer<typeof GroupedDataSchema>;

export const ShapeEnum = z.enum(['header', 'richtext', 'entries', 'bullets', 'grouped']);
export type Shape = z.infer<typeof ShapeEnum>;

export const PresetIdEnum = z.enum([
  'personal-info',
  'summary',
  'experience',
  'education',
  'projects',
  'volunteer',
  'certifications',
  'publications',
  'achievements',
  'skills',
  'languages',
  'custom',
]);
export type PresetId = z.infer<typeof PresetIdEnum>;

export const FieldConfigSchema = z
  .object({
    labels: z.record(z.string(), z.string()).default({}),
    hidden: z.array(z.string()).default([]),
  })
  .loose()
  .optional();
export type FieldConfig = z.infer<typeof FieldConfigSchema>;

const BaseSectionSchema = z
  .object({
    id: z.string(),
    preset: PresetIdEnum,
    shape: ShapeEnum,
    title: z.string(),
    /** Optional short description, used by custom sections. */
    description: z.string().optional(),
    visible: z.boolean().default(true),
    fieldConfig: FieldConfigSchema,
  })
  .loose();

export const HeaderSectionSchema = BaseSectionSchema.extend({
  shape: z.literal('header'),
  data: HeaderDataSchema,
});
export type HeaderSection = z.infer<typeof HeaderSectionSchema>;

export const RichTextSectionSchema = BaseSectionSchema.extend({
  shape: z.literal('richtext'),
  data: RichTextDataSchema,
});
export type RichTextSection = z.infer<typeof RichTextSectionSchema>;

export const EntriesSectionSchema = BaseSectionSchema.extend({
  shape: z.literal('entries'),
  data: EntriesDataSchema,
});
export type EntriesSection = z.infer<typeof EntriesSectionSchema>;

export const BulletsSectionSchema = BaseSectionSchema.extend({
  shape: z.literal('bullets'),
  data: BulletsDataSchema,
});
export type BulletsSection = z.infer<typeof BulletsSectionSchema>;

export const GroupedSectionSchema = BaseSectionSchema.extend({
  shape: z.literal('grouped'),
  data: GroupedDataSchema,
});
export type GroupedSection = z.infer<typeof GroupedSectionSchema>;

export const SectionSchema = z.discriminatedUnion('shape', [
  HeaderSectionSchema,
  RichTextSectionSchema,
  EntriesSectionSchema,
  BulletsSectionSchema,
  GroupedSectionSchema,
]);
export type Section = z.infer<typeof SectionSchema>;

export const TemplateOptionsSchema = z
  .object({
    fontSize: z.number().int().min(8).max(18).default(10),
    margin: z.enum(['compact', 'normal', 'wide']).default('normal'),
    accent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Accent must be a #RRGGBB colour')
      .default('#176F62'),
  })
  .loose();
export type TemplateOptions = z.infer<typeof TemplateOptionsSchema>;

export const DocumentTemplateSchema = z
  .object({
    id: z.string().default('classic'),
    options: TemplateOptionsSchema.default({
      fontSize: 10,
      margin: 'normal',
      accent: '#176F62',
    }),
  })
  .loose();
export type DocumentTemplate = z.infer<typeof DocumentTemplateSchema>;

export const DocumentMetaSchema = z
  .object({ title: z.string() })
  .loose();
export type DocumentMeta = z.infer<typeof DocumentMetaSchema>;

export const DocumentSchema = z
  .object({
    schemaVersion: z.literal(1).default(1),
    meta: DocumentMetaSchema,
    template: DocumentTemplateSchema.default({
      id: 'classic',
      options: { fontSize: 10, margin: 'normal', accent: '#176F62' },
    }),
    sections: z.array(SectionSchema).default([]),
  })
  .loose();
export type ResumeDocument = z.infer<typeof DocumentSchema>;

export type SectionData = Section['data'];
export type SectionShape = Shape;
export type SectionFieldConfig = FieldConfig;
