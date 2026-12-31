// Side-by-side structured diff between a base version and a target version.
import { useEffect, useState } from 'react'
import type {
  VersionCompareResponse,
  VersionDetail,
  VersionSummary,
} from '../../lib/resumes/api'
import { versionsApi } from '../../lib/resumes/api'
import { ApiError } from '../../lib/apiClient'
import { Clock, GitCompare } from 'lucide-react'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'
import { cn } from '../../lib/cn'

function changeTypeBadge(changeType: string): {
  color: string
  bg: string
  border: string
  label: string
} {
  switch (changeType) {
    case 'added':
      return {
        color: 'text-primary-teal',
        bg: 'bg-primary-teal/10',
        border: 'border-primary-teal/20',
        label: 'Added',
      }
    case 'removed':
      return {
        color: 'text-amber-accent',
        bg: 'bg-amber-container/50',
        border: 'border-amber-accent/30',
        label: 'Removed',
      }
    case 'modified':
      return {
        color: 'text-amber-accent',
        bg: 'bg-amber-container/50',
        border: 'border-amber-accent/30',
        label: 'Modified',
      }
    case 'unchanged':
    default:
      return {
        color: 'text-secondary-text',
        bg: 'bg-warm-off-white',
        border: 'border-border-hairline',
        label: 'Unchanged',
      }
  }
}

function diffLineStyle(type: string): string {
  switch (type) {
    case 'added':
      return 'text-primary-teal bg-primary-teal/20'
    case 'removed':
      return 'text-amber-accent bg-amber-container/50'
    case 'unchanged':
    default:
      return 'text-secondary-text bg-warm-off-white/50'
  }
}

export interface VersionComparisonProps {
  open: boolean
  onClose: () => void
  resumeId: string
  base: VersionSummary
  /** `null` compares the base version with the current live resume. */
  target: VersionDetail | null
}

export function VersionComparison({
  open,
  onClose,
  resumeId,
  base,
  target,
}: VersionComparisonProps) {
  const { showToast } = useToast()
  const [comparison, setComparison] = useState<VersionCompareResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const targetId = target?.id ?? null

  useEffect(() => {
    if (!open) return
    let cancelled = false
    // Data fetching requires setting loading state when the effect runs.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    setError(null)
    const request = targetId
      ? versionsApi.compareWith(resumeId, targetId, base.id, true)
      : versionsApi.compare(resumeId, { base_version_id: base.id, include_unchanged: true })
    request
      .then((data) => {
        if (!cancelled) setComparison(data)
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(
            cause instanceof ApiError
              ? cause.message
              : 'Could not load the comparison.',
          )
          showToast({
            message:
              cause instanceof ApiError ? cause.message : 'Could not load comparison.',
          })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, resumeId, targetId, base.id, showToast])

  if (!open) return null

  const closeWithReset = () => {
    setComparison(null)
    setError(null)
    setLoading(false)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={closeWithReset}
      title="Compare versions"
      description={
        target
          ? `Comparing v${base.version_number} (base) against v${target.version_number} (target).`
          : `Comparing v${base.version_number} (base) against the current live resume.`
      }
    >
      <div className="mt-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-10 text-secondary-text">
            <Clock className="h-5 w-5 animate-spin mb-2 text-secondary-text" aria-hidden="true" />
            <p>Comparing versions…</p>
          </div>
        ) : error ? (
          <div className="rounded-lg border border-amber-accent bg-amber-container/50 p-4 text-center">
            <p className="text-sm text-amber-accent">{error}</p>
          </div>
        ) : comparison ? (
          <>
            <div className="grid gap-4 mb-6 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Sections added"
                value={comparison.summary.added_sections}
               
              />
              <Stat
                label="Sections removed"
                value={comparison.summary.removed_sections}
               
              />
              <Stat
                label="Sections modified"
                value={comparison.summary.modified_sections}
               
              />
              <Stat
                label="Sections unchanged"
                value={comparison.summary.unchanged_sections}
               
              />
            </div>

            <div className="grid gap-4 mb-6 sm:grid-cols-2">
              <Stat label="Text additions" value={comparison.summary.text_additions} />
              <Stat label="Text removals" value={comparison.summary.text_removals} />
            </div>

            {(comparison.title_change || comparison.summary.template_changed) && (
              <section className="mb-6 rounded-lg border border-border-hairline bg-pure-white p-4">
                <h3 className="text-xs font-semibold text-secondary-text uppercase tracking-wider mb-3">Metadata changes</h3>
                {comparison.title_change && (
                  <div className="mb-3">
                    <p className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider">Title</p>
                    <div className="flex gap-2">
                      <div className="flex-1 rounded-md border border-amber-accent bg-amber-container/50 p-2 text-[11px] text-amber-accent">{comparison.title_change.before}</div>
                      <span className="text-secondary-text">→</span>
                      <div className="flex-1 rounded-md border border-primary-teal bg-primary-teal/10 p-2 text-[11px] text-primary-teal">{comparison.title_change.after}</div>
                    </div>
                  </div>
                )}
                {comparison.summary.template_changed && comparison.template_change && (
                  <div>
                    <p className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider">Template</p>
                    <div className="flex gap-2">
                      <div className="flex-1 rounded-md border border-amber-accent bg-amber-container/50 p-2 text-[11px] text-amber-accent">{comparison.template_change.before}</div>
                      <span className="text-secondary-text">→</span>
                      <div className="flex-1 rounded-md border border-primary-teal bg-primary-teal/10 p-2 text-[11px] text-primary-teal">{comparison.template_change.after}</div>
                    </div>
                  </div>
                )}
              </section>
            )}

            <section className="rounded-lg border border-border-hairline bg-pure-white">
              <div className="border-b border-border-hairline bg-warm-off-white p-3">
                <h3 className="text-xs font-semibold text-secondary-text uppercase tracking-wider flex items-center gap-2">
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  Section changes ({comparison.section_changes.length})
                </h3>
              </div>
              {comparison.section_changes.length === 0 ? (
                <p className="p-4 text-center text-secondary-text text-sm">No section differences.</p>
              ) : (
                <ul className="divide-y divide-border-hairline">
                  {comparison.section_changes.map((change) => {
                    const badge = changeTypeBadge(change.change_type)
                    return (
                      <li key={change.section_id} className="p-3 last:pb-2">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-medium text-main-text truncate md:max-w-[22rem]">{change.title}</span>
                          <span className={cn(badge.bg, badge.border, badge.color)}>{badge.label}</span>
                          <span className="ml-auto text-[10px] font-mono text-secondary-text uppercase">
                            {change.shape}
                          </span>
                        </div>
                        {change.summary && (
                          <p className="mb-2 text-[12px] text-secondary-text">{change.summary}</p>
                        )}
                        <div className="space-y-1">
                          {change.text_diff.map((line, index) => (
                            <div
                              key={index}
                              className={cn(
                                'flex items-start gap-1.5 px-2 text-[11px] font-mono leading-relaxed',
                                diffLineStyle(line.type),
                                line.type === 'added' ? 'pl-3 border-l-2 border-primary-teal' : '',
                                line.type === 'removed' ? 'pl-3 border-l-2 border-amber-accent' : '',
                              )}
                            >
                              <span className="shrink-0 self-start text-[10px]">
                                {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
                              </span>
                              {line.text}
                            </div>
                          ))}
                          {change.text_diff.length === 0 && (
                            <p className="px-2 text-[11px] text-secondary-text">No text changes.</p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={closeWithReset}
          className="rounded-md border border-border-hairline bg-pure-white px-4 py-2 text-sm font-medium text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        >
          Close
        </button>
      </div>
    </Dialog>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border-hairline bg-pure-white p-3">
      <p className="text-[11px] font-semibold text-secondary-text uppercase tracking-wider">{label}</p>
      <p className="mt-1 text-xl font-semibold text-main-text">{value}</p>
    </div>
  )
}
