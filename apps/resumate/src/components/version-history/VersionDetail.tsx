// Read-only inspector of a single version snapshot. It never mutates the live
// document; restoration and comparison are separate explicit actions.
import { useMemo, useState } from 'react'
import type {
  VersionDetail as VersionDetailDto,
  VersionSummary,
} from '../../lib/resumes/api'
import { Copy, FileText, LayoutTemplate } from 'lucide-react'

export interface VersionDetailProps {
  version: VersionDetailDto | null
  currentVersion: VersionSummary | null
  versions: VersionSummary[]
  onRestore: () => void
  onCompare: (baseVersion: VersionSummary) => void
  onCompareLive: () => void
}

function formatCreatedAt(createdAt: string): string {
  return new Date(createdAt).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function sourceTypeLabel(sourceType: string): string {
  return sourceType
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function VersionDetail({
  version,
  currentVersion,
  versions,
  onRestore,
  onCompare,
  onCompareLive,
}: VersionDetailProps) {
  const [baseVersionId, setBaseVersionId] = useState('')
  const compareCandidates = useMemo(
    () => versions.filter((candidate) => candidate.id !== version?.id),
    [versions, version?.id],
  )
  const resolvedBaseId = baseVersionId || currentVersion?.id || compareCandidates[0]?.id || ''
  if (!version) {
    return (
      <section className="rounded-lg border border-border-hairline bg-pure-white p-6 text-center">
        <FileText className="mx-auto h-8 w-8 text-secondary-text mb-2" aria-hidden="true" />
        <h2 className="font-headline text-lg text-deep-evergreen">Select a version</h2>
        <p className="mt-2 text-sm text-secondary-text">
          Click a version in the timeline to inspect its contents.
        </p>
      </section>
    )
  }

  const sections = (version.content as { sections?: Array<{ title: string; shape: string }> } | null)
    ?.sections ?? []

  const json = JSON.stringify(version.content, null, 2)

  return (
    <section className="rounded-lg border border-border-hairline bg-pure-white shadow-xs">
      <div className="border-b border-border-hairline bg-warm-off-white p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="inline-flex items-center rounded-md border border-border-hairline bg-pure-white px-2 py-0.5 text-[10px] font-semibold text-secondary-text uppercase tracking-tighter">
            v{version.version_number}
          </span>
          {version.is_current && (
            <span className="inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-2 py-0.5 text-[10px] font-semibold text-primary-teal">
              Current checkpoint
            </span>
          )}
          <span className="inline-flex items-center rounded-md border border-border-hairline bg-warm-off-white px-2 py-0.5 text-[10px] font-medium text-secondary-text uppercase tracking-tighter">
            {sourceTypeLabel(version.source_type)}
          </span>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-xs font-semibold text-main-text">{version.title}</p>
          <p className="text-[11px] text-secondary-text">{formatCreatedAt(version.created_at)}</p>
        </div>
      </div>

      <div className="p-4">
        {version.change_summary ? (
          <div className="mb-4">
            <p className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider mb-1">Change summary</p>
            <p className="text-main-text">{version.change_summary}</p>
          </div>
        ) : null}

        <div className="mb-4 rounded-lg border border-border-hairline bg-pure-white p-3">
          <div className="flex items-center gap-2 mb-2">
            <LayoutTemplate className="h-4 w-4 text-secondary-text" aria-hidden="true" />
            <p className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider">Content preview</p>
            <span className="ml-auto text-[11px] text-secondary-text">
              {sections.length} section{sections.length !== 1 ? 's' : ''}
            </span>
          </div>
          <ul className="space-y-1 text-sm">
            {sections.length > 0 ? (
              sections.map((section, index) => (
                <li key={index} className="flex items-center gap-2 text-secondary-text">
                  <span className="w-6 text-[10px] font-mono text-main-text">{index + 1}</span>
                  <span className="truncate text-main-text">{section.title || '(untitled)'}</span>
                  <span className="ml-auto rounded-md border border-border-hairline bg-warm-off-white px-1.5 py-0 text-[10px] font-semibold text-secondary-text uppercase">
                    {section.shape}
                  </span>
                </li>
              ))
            ) : (
              <p className="text-secondary-text text-[12px]">No sections.</p>
            )}
          </ul>
        </div>

        <details className="mt-4 rounded-lg border border-border-hairline bg-warm-off-white/50">
          <summary className="cursor-pointer list-none p-3 rounded-md border-b border-border-hairline bg-pure-white hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider">Raw document (read-only)</span>
              <span className="ml-auto text-[10px] text-secondary-text">{Math.round(json.length / 1024)} KB</span>
            </div>
          </summary>
          <pre className="p-3 text-[11px] font-mono text-secondary-text overflow-x-auto break-all">{json}</pre>
        </details>
      </div>

      <div className="border-t border-border-hairline p-4 flex flex-col gap-3">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCompareLive}
            className="inline-flex items-center gap-1.5 rounded border border-border-hairline bg-pure-white px-2.5 py-1.5 text-xs font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Compare with live resume
          </button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="compare-base-version" className="text-xs font-semibold uppercase tracking-wider text-secondary-text">
            Compare against version
          </label>
          <select
            id="compare-base-version"
            value={resolvedBaseId}
            onChange={(event) => setBaseVersionId(event.target.value)}
            className="min-w-0 flex-1 rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text focus:border-primary-teal focus:outline-none focus:ring-2 focus:ring-primary-teal/20"
          >
            {compareCandidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                v{candidate.version_number} — {candidate.is_current ? 'Current live checkpoint' : candidate.change_summary || candidate.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const base = compareCandidates.find((candidate) => candidate.id === resolvedBaseId)
              if (base) onCompare(base)
            }}
            disabled={!resolvedBaseId}
            title={!resolvedBaseId ? 'No version available to compare against' : undefined}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm font-medium text-main-text hover:border-primary-teal hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Compare
          </button>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRestore}
            className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            Restore this version
          </button>
        </div>
      </div>
    </section>
  )
}
