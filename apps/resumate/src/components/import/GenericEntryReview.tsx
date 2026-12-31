import { useState } from 'react'
import { FileText } from 'lucide-react'
import type { ReviewEntry, ReviewField } from '../../types/resumeImport'
import { fieldDisplayValue, isComplexObject, isTechnicalMetadata } from './importHelpers'
import { ExtractedDetails } from './ExtractedDetails'
import { ReviewFieldEditor } from './ReviewFieldEditor'

interface GenericEntryReviewProps {
  entry: ReviewEntry
  disabled: boolean
  entryDisabled?: boolean
  onFieldChange: (fieldId: string, value: ReviewField['value']) => void
  onFieldSelect: (fieldId: string, selected: boolean) => void
  onEntrySelect?: (entryId: string, selected: boolean) => void
}

export function GenericEntryReview({
  entry,
  disabled,
  entryDisabled,
  onFieldChange,
  onFieldSelect,
  onEntrySelect,
}: GenericEntryReviewProps) {
  const [editing, setEditing] = useState(false)

  const displayFields = entry.fields.filter(
    (f) => !isTechnicalMetadata(f) && !isComplexObject(f),
  )
  const detailFields = entry.fields.filter(
    (f) => !displayFields.some((df) => df.id === f.id),
  )

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm overflow-hidden">
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-deep-evergreen truncate">
              {entry.label ?? 'Untitled item'}
            </h3>
            <p className="mt-0.5 text-xs text-secondary-text">
              {entry.fields.length} field{entry.fields.length !== 1 ? 's' : ''} extracted
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="checkbox"
              checked={entry.selected}
              onChange={(e) => onEntrySelect?.(entry.id, e.target.checked)}
              className="shrink-0 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
              disabled={entryDisabled}
              aria-label={`Include ${entry.label ?? 'this item'}`}
            />
            {editing ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary-teal px-3 py-1.5 text-xs font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-60"
                disabled={disabled}
              >
                Save
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline bg-pure-white px-3 py-1.5 text-xs font-medium text-secondary-text hover:border-primary-teal hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" /> Edit
              </button>
            )}
          </div>
        </div>

        {/* Read-only display */}
        {!editing && (
          <div className="space-y-2">
            {displayFields.length > 0 ? (
              displayFields.map((field) => (
                <div key={field.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-deep-evergreen">{field.label}</p>
                    <p className="mt-0.5 text-sm text-main-text break-words">
                      {fieldDisplayValue(field)}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={field.selected}
                    onChange={(e) => onFieldSelect(field.id, e.target.checked)}
                    className="mt-0.5 shrink-0 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
                    aria-label={`Include ${field.label}`}
                    disabled={disabled}
                  />
                </div>
              ))
            ) : (
              <p className="text-sm text-secondary-text italic">No fields to display.</p>
            )}
          </div>
        )}

        {/* Editing form */}
        {editing && (
          <div className="mt-4 pt-4 border-t border-border-hairline space-y-3">
            {displayFields.map((field) => (
              <div key={field.id}>
                <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                  {field.label}
                </label>
                <ReviewFieldEditor
                  field={field}
                  disabled={disabled}
                  onChange={(value) => onFieldChange(field.id, value)}
                />
              </div>
            ))}
          </div>
        )}

        {(detailFields.length > 0) && (
          <ExtractedDetails fields={detailFields} title="Extracted details" />
        )}
      </div>
    </section>
  )
}
