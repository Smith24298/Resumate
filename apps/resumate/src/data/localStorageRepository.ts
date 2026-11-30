import {
  formatMigrationIssues,
  migrateDocument,
  type MigrationIssue,
} from '../model/migrate'
import { sampleResumeDocument } from '../model/sample'
import type { ResumeDocument } from '../model/schema'
import {
  createId,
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

export const SUMMARY_KEY = 'resumate:resumes'
export const DOCUMENT_KEY_PREFIX = 'resumate:doc:'
export const PURGE_AFTER_DAYS = 30

type StoredSummary = ResumeSummary & { deletedAt?: string }

export interface RepositoryDelay {
  min: number
  max: number
}

let delay: RepositoryDelay = { min: 150, max: 300 }
let saveFailureEnabled = false

/** Configurable so tests can run instantly while the app shows real async states. */
export function configureRepositoryDelay(value: number | RepositoryDelay): void {
  if (typeof value === 'number') {
    delay = { min: value, max: value }
    return
  }
  delay = { min: Math.max(0, value.min), max: Math.max(value.min, value.max) }
}

export function setRepositoryFailureMode(enabled: boolean): void {
  saveFailureEnabled = enabled
}

export class DocumentMigrationError extends Error {
  readonly issues: MigrationIssue[]

  constructor(issues: MigrationIssue[]) {
    super(`Invalid resume document: ${formatMigrationIssues(issues).join('; ')}`)
    this.name = 'DocumentMigrationError'
    this.issues = issues
  }
}

function storage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

async function artificialDelay(): Promise<void> {
  if (delay.max <= 0) return
  const duration = delay.min + Math.random() * Math.max(0, delay.max - delay.min)
  await new Promise<void>((resolve) => setTimeout(resolve, duration))
}

function readSummaries(): StoredSummary[] {
  const store = storage()
  if (!store) return []
  try {
    const raw = store.getItem(SUMMARY_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is StoredSummary => {
      if (!entry || typeof entry !== 'object') return false
      const candidate = entry as Partial<StoredSummary>
      return (
        typeof candidate.id === 'string' &&
        typeof candidate.title === 'string' &&
        typeof candidate.updatedAt === 'string'
      )
    })
  } catch {
    return []
  }
}

function writeSummaries(summaries: StoredSummary[]): void {
  storage()?.setItem(SUMMARY_KEY, JSON.stringify(summaries))
}

function publicSummary(summary: StoredSummary): ResumeSummary {
  return {
    id: summary.id,
    title: summary.title,
    templateId: summary.templateId,
    createdAt: summary.createdAt,
    updatedAt: summary.updatedAt,
    sectionCount: summary.sectionCount,
  }
}

function readDocument(id: string): ResumeDocument | null {
  const raw = storage()?.getItem(`${DOCUMENT_KEY_PREFIX}${id}`)
  if (!raw) return null
  try {
    const result = migrateDocument(JSON.parse(raw) as unknown)
    if (!result.ok) {
      if (import.meta.env.DEV) console.warn(`Skipping invalid stored resume ${id}:`, result.message)
      return null
    }
    return result.document
  } catch {
    return null
  }
}

function stripRepositoryId(document: ResumeDocument): ResumeDocument {
  const copy = { ...document } as Partial<CreatedResume>
  delete copy.id
  return copy as ResumeDocument
}

function writeDocument(id: string, document: ResumeDocument): void {
  storage()?.setItem(`${DOCUMENT_KEY_PREFIX}${id}`, JSON.stringify(stripRepositoryId(document)))
}

function summaryFor(id: string, document: ResumeDocument, createdAt: string): ResumeSummary {
  return {
    id,
    title: document.meta.title,
    templateId: document.template.id,
    createdAt,
    updatedAt: createdAt,
    sectionCount: document.sections.length,
  }
}

export class LocalStorageRepository implements ResumeRepository {
  constructor() {
    this.purgeExpired()
  }

  /** Removes documents deleted more than 30 days ago. Called once on app start. */
  purgeExpired(): void {
    const store = storage()
    if (!store) return
    const cutoff = Date.now() - PURGE_AFTER_DAYS * 24 * 60 * 60 * 1000
    const kept = readSummaries().filter((summary) => {
      if (!summary.deletedAt) return true
      const deletedAt = Date.parse(summary.deletedAt)
      if (!Number.isFinite(deletedAt) || deletedAt > cutoff) return true
      store.removeItem(`${DOCUMENT_KEY_PREFIX}${summary.id}`)
      return false
    })
    if (kept.length !== readSummaries().length) writeSummaries(kept)
  }

  async list(): Promise<ResumeSummary[]> {
    await artificialDelay()
    return readSummaries()
      .filter((summary) => !summary.deletedAt)
      .map(publicSummary)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  }

  async get(id: string): Promise<ResumeDocument | null> {
    await artificialDelay()
    const summary = readSummaries().find((candidate) => candidate.id === id)
    if (!summary || summary.deletedAt) return null
    return readDocument(id)
  }

  async create(input: CreateResumeInput = {}): Promise<CreatedResume> {
    await artificialDelay()
    const summaries = readSummaries()
    const from = input.from
    const baseTitle =
      input.title?.trim() ||
      (from === 'sample'
        ? sampleResumeDocument.meta.title
        : from && typeof from === 'object'
          ? from.meta.title
          : DEFAULT_RESUME_TITLE)
    const title = uniqueTitle(baseTitle, summaries.map((summary) => summary.title))
    const document =
      from === 'sample'
        ? createSampleDocument(title)
        : from && typeof from === 'object'
          ? createImportedDocument(stripRepositoryId(from), title)
          : createBlankDocument(title)

    const id = createId()
    const now = new Date().toISOString()
    writeDocument(id, document)
    writeSummaries([...summaries, summaryFor(id, document, now)])
    return { ...document, id }
  }

  async save(id: string, document: ResumeDocument): Promise<ResumeSummary> {
    await artificialDelay()
    if (saveFailureEnabled) {
      throw new Error('Simulated save failure. Disable the dev toggle and retry.')
    }

    const result = migrateDocument(stripRepositoryId(document))
    if (!result.ok) throw new DocumentMigrationError(result.issues)

    const summaries = readSummaries()
    const index = summaries.findIndex((summary) => summary.id === id && !summary.deletedAt)
    if (index === -1) throw new Error('Resume not found')

    writeDocument(id, result.document)
    const updated: StoredSummary = {
      ...summaries[index],
      title: result.document.meta.title || summaries[index].title,
      templateId: result.document.template.id,
      sectionCount: result.document.sections.length,
      updatedAt: new Date().toISOString(),
    }
    summaries[index] = updated
    writeSummaries(summaries)
    return publicSummary(updated)
  }

  async rename(id: string, title: string): Promise<ResumeSummary> {
    await artificialDelay()
    const trimmed = title.trim()
    if (!trimmed) throw new Error('Title cannot be empty')

    const summaries = readSummaries()
    const index = summaries.findIndex((summary) => summary.id === id && !summary.deletedAt)
    if (index === -1) throw new Error('Resume not found')

    const document = readDocument(id)
    if (document) {
      writeDocument(id, { ...document, meta: { ...document.meta, title: trimmed } })
    }
    summaries[index] = { ...summaries[index], title: trimmed }
    writeSummaries(summaries)
    return publicSummary(summaries[index])
  }

  async duplicate(id: string): Promise<CreatedResume> {
    await artificialDelay()
    const summaries = readSummaries()
    const source = summaries.find((summary) => summary.id === id && !summary.deletedAt)
    if (!source) throw new Error('Resume not found')

    const original = readDocument(id)
    if (!original) throw new Error('Resume not found')

    const copyId = createId()
    const title = uniqueTitle(
      `${source.title} (copy)`,
      summaries.map((summary) => summary.title),
    )
    const copy = createImportedDocument(original, title)
    const now = new Date().toISOString()
    writeDocument(copyId, copy)
    writeSummaries([...summaries, summaryFor(copyId, copy, now)])
    return { ...copy, id: copyId }
  }

  async remove(id: string): Promise<void> {
    await artificialDelay()
    const summaries = readSummaries()
    const index = summaries.findIndex((summary) => summary.id === id && !summary.deletedAt)
    if (index === -1) return
    summaries[index] = { ...summaries[index], deletedAt: new Date().toISOString() }
    writeSummaries(summaries)
  }

  async restore(id: string): Promise<void> {
    await artificialDelay()
    const summaries = readSummaries()
    const index = summaries.findIndex((summary) => summary.id === id)
    if (index === -1) return
    summaries[index] = publicSummary(summaries[index])
    writeSummaries(summaries)
  }

  setSaveFailure(enabled: boolean): void {
    setRepositoryFailureMode(enabled)
  }
}
