import { useState } from 'react'
import type { ReviewEntry, ReviewField } from '../../types/resumeImport'
import { fieldDisplayValue, formatDateRange } from './importHelpers'
import { ExtractedDetails } from './ExtractedDetails'
import { ReviewFieldEditor } from './ReviewFieldEditor'

interface EducationReviewProps {
  entry: ReviewEntry
  disabled: boolean
  entryDisabled?: boolean
  onFieldChange: (fieldId: string, value: ReviewField['value']) => void
  onFieldSelect: (fieldId: string, selected: boolean) => void
  onEntrySelect?: (entryId: string, selected: boolean) => void
}

function getField(entry: ReviewEntry, key: string): ReviewField | undefined {
  return entry.fields.find((f) => f.key === key)
}

function fallbackField(key: string, label: string, value: ReviewField['value'], value_type: ReviewField['value_type']): ReviewField {
  return {
    id: `__fallback_${key}`,
    key,
    label,
    value,
    value_type,
    selected: true,
    editable: true,
    confidence: null,
    warning: null,
    original_value: value,
    source_path: null,
  }
}

function formatEntryDate(entry: ReviewEntry): string | null {
  const start = getField(entry, 'start_date')
  const end = getField(entry, 'end_date')
  const current = getField(entry, 'is_current')
  return formatDateRange({
    start: typeof start?.value === 'string' ? start.value : null,
    end: typeof end?.value === 'string' ? end.value : null,
    current: typeof current?.value === 'boolean' ? current.value : undefined,
  })
}

function EditIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-3.5 w-3.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 19l7-7 3 3-7 7-3-3z" />
      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="M2 2l7.586 7.586" />
      <circle cx="11" cy="11" r="2" />
    </svg>
  )
}

export function EducationReview({
  entry,
  disabled,
  entryDisabled,
  onFieldChange,
  onEntrySelect,
}: EducationReviewProps) {
  const degreeField = getField(entry, 'degree') ?? fallbackField('degree', 'Degree / accreditation', '', 'string')
  const institutionField = getField(entry, 'institution') ?? fallbackField('institution', 'Institution', '', 'string')
  const fieldOfStudyField = getField(entry, 'field_of_study') ?? fallbackField('field_of_study', 'Field of study', [], 'list')
  const gradeField = getField(entry, 'grade') ?? fallbackField('grade', 'Grade / GPA', '', 'string')
  const locField = getField(entry, 'location') ?? fallbackField('location', 'Location', '', 'string')
  const dateLabel = formatEntryDate(entry)
  const startField = getField(entry, 'start_date') ?? fallbackField('start_date', 'Start date', null, 'date')
  const endField = getField(entry, 'end_date') ?? fallbackField('end_date', 'End date', null, 'date')
  const currentField = getField(entry, 'is_current')

  const [editing, setEditing] = useState(false)

  const detailFields = entry.fields.filter(
    (f) =>
      f.key !== 'degree' &&
      f.key !== 'institution' &&
      f.key !== 'field_of_study' &&
      f.key !== 'grade' &&
      f.key !== 'location' &&
      f.key !== 'start_date' &&
      f.key !== 'end_date' &&
      f.key !== 'is_current' &&
      f.key !== 'accreditation_raw' &&
      f.key !== 'education_level',
  )

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm overflow-hidden">
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="min-w-0">
              {degreeField ? (
                <h3 className="text-base font-semibold text-deep-evergreen truncate">
                  {fieldDisplayValue(degreeField)}
                </h3>
              ) : (
                <h3 className="text-base font-semibold text-deep-evergreen">
                  {entry.label ?? 'Untitled education'}
                </h3>
              )}
              <div className="flex items-center gap-1.5 mt-1">
                {institutionField && (
                  <span className="text-sm text-main-text truncate">
                    {fieldDisplayValue(institutionField)}
                  </span>
                )}
                {institutionField && fieldOfStudyField && <span className="text-xs text-secondary-text">•</span>}
                {fieldOfStudyField && (
                  <span className="text-sm text-main-text truncate">
                    {fieldDisplayValue(fieldOfStudyField)}
                  </span>
                )}
              </div>
              {dateLabel && (
                <p className="mt-0.5 text-xs text-secondary-text">{dateLabel}</p>
              )}
              {gradeField && fieldDisplayValue(gradeField) && (
                <p className="mt-0.5 text-xs text-secondary-text">
                  Grade / GPA: {fieldDisplayValue(gradeField)}
                </p>
              )}
              {locField && fieldDisplayValue(locField) && (
                <p className="mt-0.5 text-xs text-secondary-text">
                  <span className="mr-1 inline text-secondary-text">📍</span>
                  {fieldDisplayValue(locField)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="checkbox"
              checked={entry.selected}
              onChange={(e) => onEntrySelect?.(entry.id, e.target.checked)}
              className="shrink-0 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
              disabled={entryDisabled}
              aria-label={`Include ${entry.label ?? 'this education'}`}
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
                <EditIcon /> Edit
              </button>
            )}
          </div>
        </div>

        {editing && (
          <div className="mt-4 pt-4 border-t border-border-hairline grid gap-3 sm:grid-cols-2">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Degree / accreditation
              </label>
              <ReviewFieldEditor
                field={degreeField}
                disabled={disabled}
                onChange={(value) => onFieldChange(degreeField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Institution
              </label>
              <ReviewFieldEditor
                field={institutionField}
                disabled={disabled}
                onChange={(value) => onFieldChange(institutionField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Field of study
              </label>
              <ReviewFieldEditor
                field={fieldOfStudyField}
                disabled={disabled}
                onChange={(value) => onFieldChange(fieldOfStudyField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Grade / GPA
              </label>
              <ReviewFieldEditor
                field={gradeField}
                disabled={disabled}
                onChange={(value) => onFieldChange(gradeField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Location
              </label>
              <ReviewFieldEditor
                field={locField}
                disabled={disabled}
                onChange={(value) => onFieldChange(locField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Description / notes
              </label>
              <ReviewFieldEditor
                field={getField(entry, 'description') ?? fallbackField('description', 'Description / notes', '', 'string')}
                disabled={disabled}
                onChange={(value) => onFieldChange(getField(entry, 'description')!.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                Start date
              </label>
              <ReviewFieldEditor
                field={startField}
                disabled={disabled}
                onChange={(value) => onFieldChange(startField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                End date
              </label>
              <ReviewFieldEditor
                field={endField}
                disabled={disabled}
                onChange={(value) => onFieldChange(endField.id, value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-1 flex items-end">
              <label className="inline-flex items-center gap-1.5 text-xs text-secondary-text mb-0">
                <input
                  type="checkbox"
                  checked={Boolean(currentField?.value)}
                  onChange={(e) => onFieldChange(currentField!.id, e.target.checked)}
                  disabled={disabled}
                  className="rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
                />
                Current / Present
              </label>
            </div>
          </div>
        )}

        {(detailFields.length > 0) && (
          <ExtractedDetails fields={detailFields} title="Extracted details" />
        )}
      </div>
    </section>
  )
}
