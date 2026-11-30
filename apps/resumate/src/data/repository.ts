import type { ResumeDocument } from '../model/schema'

export interface ResumeSummary {
  id: string
  title: string
  templateId: string
  createdAt: string
  updatedAt: string
  sectionCount: number
}

export type CreateResumeInput = {
  title?: string
  from?: 'blank' | 'sample' | ResumeDocument
}

/** The resume id is repository metadata, not part of the validated document. */
export type CreatedResume = ResumeDocument & { id: string }

export interface ResumeRepository {
  list(): Promise<ResumeSummary[]>
  get(id: string): Promise<ResumeDocument | null>
  create(input?: CreateResumeInput): Promise<CreatedResume>
  save(id: string, doc: ResumeDocument): Promise<ResumeSummary>
  rename(id: string, title: string): Promise<ResumeSummary>
  duplicate(id: string): Promise<CreatedResume>
  remove(id: string): Promise<void>
  restore(id: string): Promise<void>
  /** Development-only switch used to exercise the editor's failure path. */
  setSaveFailure?(enabled: boolean): void
}

export const DEFAULT_RESUME_TITLE = 'Untitled resume'

/** crypto.randomUUID is used in browsers; the fallback keeps node/jsdom tests usable. */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `resume_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

/** "Untitled resume", "Untitled resume 2", "Untitled resume 3", ... */
export function uniqueTitle(base: string, existingTitles: readonly string[]): string {
  const trimmed = base.trim() || DEFAULT_RESUME_TITLE
  const used = new Set(existingTitles)
  if (!used.has(trimmed)) return trimmed

  let suffix = 2
  while (used.has(`${trimmed} ${suffix}`)) suffix += 1
  return `${trimmed} ${suffix}`
}
