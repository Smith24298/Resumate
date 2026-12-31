// A chronological list of resume versions. Each row opens the version detail
// inspector when selected.
import type { VersionSummary } from '../../lib/resumes/api'
import { Clock } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface VersionTimelineProps {
  versions: VersionSummary[]
  isLoading: boolean
  onSelect: (version: VersionSummary) => void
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

export function VersionTimeline({
  versions,
  isLoading,
  onSelect,
}: VersionTimelineProps) {
  const ordered = [...versions].sort(
    (a, b) => b.version_number - a.version_number,
  )

  if (isLoading) {
    return (
      <div role="region" aria-label="Version history loading">
        <div className="flex flex-col items-center justify-center py-10 text-secondary-text">
          <Clock className="h-5 w-5 animate-spin mb-2 text-secondary-text" aria-hidden="true" />
          <p>Loading version history…</p>
        </div>
      </div>
    )
  }

  if (ordered.length === 0) {
    return (
      <div role="region" aria-label="Version history empty">
        <div className="flex flex-col items-center justify-center py-10 text-center sm:text-left">
          <p className="text-secondary-text">No versions yet.</p>
          <p className="mt-1 text-xs text-secondary-text">
            Create a checkpoint to save a snapshot of this resume.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      className="overflow-x-auto rounded-lg border border-border-hairline bg-pure-white shadow-xs"
      role="region"
      aria-label="Resume versions"
      tabIndex={0}
    >
      <table className="w-full min-w-[520px] text-sm text-left border-collapse" aria-label="Resume versions">
        <thead>
          <tr className="border-b border-border-hairline bg-warm-off-white">
            <th scope="col" className="p-3 text-left text-xs font-semibold text-secondary-text uppercase tracking-wider">
              Version
            </th>
            <th scope="col" className="p-3 text-left text-xs font-semibold text-secondary-text uppercase tracking-wider hidden sm:table-cell">
              Saved
            </th>
            <th scope="col" className="p-3 text-left text-xs font-semibold text-secondary-text uppercase tracking-wider hidden md:table-cell">
              Source
            </th>
            <th scope="col" className="p-3 text-left text-xs font-semibold text-secondary-text uppercase tracking-wider">
              Change summary
            </th>
            <th scope="col" className="p-3 text-left text-xs font-semibold text-secondary-text uppercase tracking-wider">
              Title
            </th>
            <th scope="col" className="p-3 text-right text-xs font-semibold text-secondary-text uppercase tracking-wider">
              Status
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {ordered.map((version) => (
            <tr
              key={version.id}
              className="border-b border-border-hairline group last:border-0"
            >
              <td className="p-3">
                <button
                  type="button"
                  onClick={() => onSelect(version)}
                  aria-label={`Inspect version ${version.version_number}${version.is_current ? ' (current)' : ''}`}
                  className={cn(
                    'w-full flex items-center gap-2 text-left p-0 text-main-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal transition-colors',
                    version.is_current ? 'text-primary-teal font-semibold' : '',
                  )}
                >
                  <span className="font-mono text-mono-sm">
                    v{version.version_number}
                  </span>
                  {version.is_current && (
                    <span className="flex h-5 items-center rounded-md bg-primary-teal/10 px-1.5 text-[10px] font-semibold text-primary-teal">
                      Current
                    </span>
                  )}
                </button>
              </td>
              <td className="p-3 text-secondary-text hidden sm:table-cell">
                {formatCreatedAt(version.created_at)}
              </td>
              <td className="p-3 hidden md:table-cell">
                <span className="inline-flex items-center rounded-md border border-border-hairline bg-warm-off-white px-2 py-0.5 text-[10px] font-medium text-secondary-text uppercase tracking-tighter">
                  {sourceTypeLabel(version.source_type)}
                </span>
              </td>
              <td className="p-3">
                <p className="text-main-text">{version.change_summary ?? 'No summary'}</p>
              </td>
              <td className="p-3">
                <p className="text-main-text font-medium truncate">{version.title}</p>
              </td>
              <td className="p-3 text-right">
                {version.is_current ? (
                  <span className="inline-flex items-center rounded-md border border-primary-teal/30 bg-primary-teal/10 px-2 py-0.5 text-[10px] font-semibold text-primary-teal">
                    Live checkpoint
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-secondary-text">Historical</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
