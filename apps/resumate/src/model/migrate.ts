import { DocumentSchema, type ResumeDocument } from './schema'

export interface MigrationIssue {
  path: string
  message: string
}

export type MigrationResult =
  | { ok: true; document: ResumeDocument }
  | { ok: false; issues: MigrationIssue[]; message: string }

export class DocumentMigrationError extends Error {
  readonly issues: MigrationIssue[]

  constructor(issues: MigrationIssue[]) {
    super(`Invalid resume document: ${formatMigrationIssues(issues).join('; ')}`)
    this.name = 'DocumentMigrationError'
    this.issues = issues
  }
}

export const CURRENT_SCHEMA_VERSION = 1

type RawDocument = Record<string, unknown>
type Migration = (raw: RawDocument) => RawDocument

/**
 * Keyed by the version being upgraded *from*. Only v1 exists today; the map is
 * kept so adding a version never changes the read path.
 */
const migrations: Record<number, Migration> = {
  // 0: (raw) => ({
  //   ...raw,
  //   schemaVersion: 1,
  //   meta: { title: String(raw.title ?? 'Untitled resume') },
  // }),
}

function issuesFromZod(error: {
  issues: Array<{ path: PropertyKey[]; message: string }>
}): MigrationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.map(String).join('.') : '_root',
    message: issue.message,
  }))
}

/** Returns a typed result; callers must never have to catch a validation exception. */
export function migrateDocument(raw: unknown): MigrationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      issues: [{ path: '_root', message: 'Expected a resume document object' }],
      message: 'This file does not contain a resume document.',
    }
  }

  let current = raw as RawDocument

  for (let step = 0; step < 20; step += 1) {
    const version = typeof current.schemaVersion === 'number' ? current.schemaVersion : CURRENT_SCHEMA_VERSION
    if (version === CURRENT_SCHEMA_VERSION) break

    const migration = migrations[version]
    if (!migration) {
      return {
        ok: false,
        issues: [
          {
            path: 'schemaVersion',
            message: `Unsupported schema version ${version}; cannot migrate to ${CURRENT_SCHEMA_VERSION}`,
          },
        ],
        message: 'This resume was created with a newer or unknown version.',
      }
    }

    current = migration(current)
  }

  const parsed = DocumentSchema.safeParse(current)
  if (parsed.success) return { ok: true, document: parsed.data }

  const issues = issuesFromZod(parsed.error)
  return {
    ok: false,
    issues,
    message: `This resume has ${issues.length} invalid field${issues.length === 1 ? '' : 's'}.`,
  }
}

export function formatMigrationIssues(issues: readonly MigrationIssue[]): string[] {
  return issues.map((issue) => `${issue.path}: ${issue.message}`)
}
