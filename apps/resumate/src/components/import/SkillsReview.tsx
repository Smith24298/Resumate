import { useMemo, useState } from 'react'
import { Search, CheckCircle2 } from 'lucide-react'
import { skillName } from './importHelpers'

interface SkillsReviewProps {
  entry: import('../../types/resumeImport').ReviewEntry
  disabled: boolean
  onFieldSelect: (fieldId: string, selected: boolean) => void
}

export function SkillsReview({
  entry,
  disabled,
  onFieldSelect,
}: SkillsReviewProps) {
  const [search, setSearch] = useState('')

  const fields = useMemo(
    () =>
      entry.fields
        .slice()
        .sort((a, b) => skillName(a).localeCompare(skillName(b)))
        .filter((f) => skillName(f).toLowerCase().includes(search.toLowerCase())),
    [entry.fields, search],
  )

  const allSelected = fields.length > 0 && fields.every((f) => f.selected)

  const handleSelectAll = (checked: boolean) => {
    for (const f of fields) {
      onFieldSelect(f.id, checked)
    }
  }

  const handleFieldSelect = (fieldId: string, checked: boolean) => {
    onFieldSelect(fieldId, checked)
  }

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm">
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-deep-evergreen">
              Skills {entry.confidence != null && `(${Math.round(entry.confidence * 100)}%)`}
            </h3>
            <p className="text-xs text-secondary-text">
              Select the skills to include on your resume.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-secondary-text" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search skills…"
                className="pl-9 w-48 rounded-md border border-border-hairline bg-pure-white px-3 py-1.5 text-sm text-main-text focus:outline-none focus:ring-1 focus:ring-primary-teal"
                disabled={disabled}
              />
            </div>
            <button
              type="button"
              onClick={() => handleSelectAll(!allSelected)}
              disabled={disabled || fields.length === 0}
              className={`text-xs font-medium transition-colors rounded-md px-2.5 py-1.5 border ${
                allSelected
                  ? 'border-primary-teal bg-primary-teal/10 text-primary-teal hover:bg-primary-teal/20'
                  : 'border-border-hairline text-secondary-text hover:text-primary-teal hover:border-primary-teal/50'
              } disabled:opacity-50`}
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {fields.map((field) => {
            const name = skillName(field)
            return (
              <label
                key={field.id}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${
                  field.selected
                    ? 'border-primary-teal bg-primary-teal/5 text-primary-teal'
                    : 'border-border-hairline bg-pure-white text-main-text hover:border-primary-teal/50 hover:bg-warm-off-white/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={field.selected}
                  onChange={(e) => handleFieldSelect(field.id, e.target.checked)}
                  className="shrink-0 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
                  disabled={disabled || !field.editable}
                  aria-label={`Include ${name}`}
                />
                <span className="text-sm truncate">{name}</span>
                {field.selected && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary-teal" aria-hidden="true" />
                )}
              </label>
            )
          })}
          {fields.length === 0 && (
            <div className="col-span-full py-8 text-center text-sm text-secondary-text">
              No skills found matching your search.
            </div>
          )}
        </div>

        {entry.fields.length !== fields.length && (
          <p className="mt-3 text-[10px] uppercase tracking-wider text-secondary-text font-medium">
            Showing {fields.length} of {entry.fields.length} skills
          </p>
        )}
      </div>
    </section>
  )
}
