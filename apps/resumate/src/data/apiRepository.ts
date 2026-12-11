import {
  DEFAULT_RESUME_TITLE,
  uniqueTitle,
  type CreatedResume,
  type CreateResumeInput,
  type ResumeRepository,
  type ResumeSummary,
} from './repository'
import {
  createBlankDocument,
  createImportedDocument,
  createSampleDocument,
} from './seed'
import {
  DocumentMigrationError,
  migrateDocument,
} from '../model/migrate'
import { sampleResumeDocument } from '../model/sample'
import type { ResumeDocument } from '../model/schema'
import {
  isNotFound,
  resumeApi,
  type ResumeRecord,
} from '../lib/resumes/api'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stripRepositoryId(document: ResumeDocument): ResumeDocument {
  const copy = { ...document } as ResumeDocument & { id?: string }
  delete copy.id
  return copy
}

/**
 * The backend stores `title` separately from `content`. Treat the column as
 * authoritative so older records with a stale `meta.title` still render correctly.
 */
function documentFromRecord(record: ResumeRecord): ResumeDocument {
  const content = isRecord(record.content) ? record.content : {}
  const meta = isRecord(content.meta) ? content.meta : {}
  const result = migrateDocument({
    ...content,
    meta: { ...meta, title: record.title },
  })

  if (!result.ok) throw new DocumentMigrationError(result.issues)
  return result.document
}

function summaryFromRecord(record: ResumeRecord): ResumeSummary {
  const content = isRecord(record.content) ? record.content : {}
  const template = isRecord(content.template) ? content.template : {}
  const sections = Array.isArray(content.sections) ? content.sections : []

  return {
    id: record.id,
    title: record.title,
    templateId: typeof template.id === 'string' && template.id ? template.id : 'classic',
    createdAt: record.created_at,
    updatedAt: record.updated_at,
    sectionCount: sections.length,
  }
}

/**
 * Backend-backed repository.
 *
 * The canonical editor document lives in the resume `content` JSON column; the
 * backend `title` column stays authoritative for display. Document reads run
 * through `migrateDocument`, so older stored documents are upgraded before
 * reaching the editor.
 */
export class ApiResumeRepository implements ResumeRepository {
  async list(): Promise<ResumeSummary[]> {
    const records = await resumeApi.list()
    return records.map(summaryFromRecord).sort((a, b) => {
      const byUpdated = Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      return Number.isFinite(byUpdated) ? byUpdated : 0
    })
  }

  async get(id: string): Promise<ResumeDocument | null> {
    try {
      const record = await resumeApi.get(id)
      return documentFromRecord(record)
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async create(input: CreateResumeInput = {}): Promise<CreatedResume> {
    const existingTitles = (await resumeApi.list()).map((record) => record.title)
    const from = input.from
    const baseTitle =
      input.title?.trim() ||
      (from === 'sample'
        ? sampleResumeDocument.meta.title
        : from && typeof from === 'object'
          ? from.meta.title
          : DEFAULT_RESUME_TITLE)

    const document =
      from === 'sample'
        ? createSampleDocument(baseTitle)
        : from && typeof from === 'object'
          ? createImportedDocument(stripRepositoryId(from), baseTitle)
          : createBlankDocument(baseTitle)

    document.meta.title = uniqueTitle(baseTitle, existingTitles)
    const record = await resumeApi.create({
      title: document.meta.title,
      content: stripRepositoryId(document),
    })

    return { ...documentFromRecord(record), id: record.id }
  }

  async save(id: string, document: ResumeDocument): Promise<ResumeSummary> {
    const stripped = stripRepositoryId(document)
    const result = migrateDocument(stripped)
    if (!result.ok) throw new DocumentMigrationError(result.issues)

    const record = await resumeApi.update(id, {
      title: result.document.meta.title,
      content: result.document,
    })
    return summaryFromRecord(record)
  }

  async rename(id: string, title: string): Promise<ResumeSummary> {
    const trimmed = title.trim()
    if (!trimmed) throw new Error('Title cannot be empty')

    const record = await resumeApi.update(id, { title: trimmed })
    return summaryFromRecord(record)
  }

  async duplicate(id: string): Promise<CreatedResume> {
    const source = await resumeApi.get(id)
    const document = documentFromRecord(source)
    const existingTitles = (await resumeApi.list()).map((record) => record.title)
    const title = uniqueTitle(`${document.meta.title} (copy)`, existingTitles)
    const copy = createImportedDocument(document, title)

    const record = await resumeApi.create({
      title,
      content: stripRepositoryId(copy),
    })
    return { ...documentFromRecord(record), id: record.id }
  }

  async remove(id: string): Promise<void> {
    await resumeApi.remove(id)
  }
}
