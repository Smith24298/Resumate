import { Mail, Phone, Link2, MapPin } from 'lucide-react'
import type { ReviewEntry, ReviewField } from '../../types/resumeImport'
import { fieldDisplayValue, isTechnicalMetadata } from './importHelpers'
import { ExtractedDetails } from './ExtractedDetails'
import { ReviewFieldEditor } from './ReviewFieldEditor'

interface PersonalInfoReviewProps {
  entry: ReviewEntry
  disabled: boolean
  onFieldChange: (fieldId: string, value: ReviewField['value']) => void
  onFieldSelect: (fieldId: string, selected: boolean) => void
}

function groupLocationFields(fields: ReviewField[]): {
  primary: ReviewField | null
  grouped: ReviewField[]
} {
  const locationKeys = [
    'location_formatted',
    'location',
    'location_rawInput',
    'location_raw',
    'city',
    'state',
    'country',
    'postalCode',
  ]
  const primary =
    fields.find((f) => f.key === 'location_formatted') ??
    fields.find((f) => f.key === 'location') ??
    fields.find((f) => locationKeys.includes(f.key)) ??
    null
  const grouped = fields.filter((f) => locationKeys.includes(f.key) && f.id !== primary?.id)
  return { primary, grouped }
}

function groupContactFields(fields: ReviewField[]): {
  emails: ReviewField[]
  phones: ReviewField[]
  websites: ReviewField[]
  others: ReviewField[]
} {
  const emails = fields.filter((f) => f.key === 'email')
  const phones = fields.filter((f) => f.key === 'phone')
  const websites = fields.filter((f) => f.key === 'website')
  const others = fields.filter(
    (f) =>
      f.key !== 'email' &&
      f.key !== 'phone' &&
      f.key !== 'website' &&
      !f.key.startsWith('location_') &&
      f.key !== 'accreditation_raw' &&
      !f.key.startsWith('unknown_') &&
      !isTechnicalMetadata(f),
  )
  return { emails, phones, websites, others }
}

export function PersonalInfoReview({
  entry,
  disabled,
  onFieldChange,
  onFieldSelect,
}: PersonalInfoReviewProps) {
  const fields = entry.fields
  const { primary: locationPrimary, grouped: locationGrouped } = groupLocationFields(fields)
  const { emails, phones, websites, others } = groupContactFields(fields)
  const nameField = fields.find((f) => f.key === 'full_name')
  const headlineField = fields.find((f) => f.key === 'profession')

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm">
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        {/* Header row: name + headline */}
        <div className="mb-4">
          {nameField && (
            <h2 className="text-xl font-headline font-semibold text-deep-evergreen">
              {fieldDisplayValue(nameField)}
            </h2>
          )}
          {headlineField && (
            <p className="mt-1 text-sm text-secondary-text">
              {fieldDisplayValue(headlineField)}
            </p>
          )}
        </div>

        {/* Contact row */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4">
          {emails.length > 0 && (
            <div className="rounded-lg border border-border-hairline bg-warm-off-white/50 p-3">
              <div className="flex items-start gap-2">
                <Mail className="h-4 w-4 shrink-0 text-secondary-text mt-0.5" aria-hidden="true" />
                <p className="text-sm text-main-text min-w-0">
                  {emails.map((f) => fieldDisplayValue(f)).join(', ')}
                </p>
              </div>
            </div>
          )}
          {phones.length > 0 && (
            <div className="rounded-lg border border-border-hairline bg-warm-off-white/50 p-3">
              <div className="flex items-start gap-2">
                <Phone className="h-4 w-4 shrink-0 text-secondary-text mt-0.5" aria-hidden="true" />
                <p className="text-sm text-main-text min-w-0">
                  {phones.map((f) => fieldDisplayValue(f)).join(', ')}
                </p>
              </div>
            </div>
          )}
          {websites.length > 0 && (
            <div className="rounded-lg border border-border-hairline bg-warm-off-white/50 p-3">
              <div className="flex items-start gap-2">
                <Link2 className="h-4 w-4 shrink-0 text-secondary-text mt-0.5" aria-hidden="true" />
                <p className="text-sm text-main-text min-w-0">
                  {websites.map((f) => fieldDisplayValue(f)).join(', ')}
                </p>
              </div>
            </div>
          )}
          {locationPrimary && (
            <div className="rounded-lg border border-border-hairline bg-warm-off-white/50 p-3">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-secondary-text mt-0.5" aria-hidden="true" />
                <p className="text-sm text-main-text min-w-0">
                  {fieldDisplayValue(locationPrimary)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Other fields (first name, last name, etc.) as editable list */}
        {others.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-2">
              Other contact details
            </p>
            {others.map((field) => (
              <div
                key={field.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-border-hairline bg-pure-white"
              >
                <span className="text-xs text-secondary-text">{field.label}</span>
                <ReviewFieldEditor
                  field={field}
                  disabled={disabled}
                  onChange={(value) => onFieldChange(field.id, value)}
                />
                <input
                  type="checkbox"
                  checked={field.selected}
                  onChange={(e) => onFieldSelect(field.id, e.target.checked)}
                  className="rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
                  aria-label={`Include ${field.label}`}
                />
              </div>
            ))}
          </div>
        )}

        {/* Grouped location fields under details disclosure */}
        {locationGrouped.length > 0 && (
          <ExtractedDetails fields={locationGrouped} title="Location details" />
        )}

        {/* All other technical/hidden fields under "More extracted details" */}
        {fields.some(isTechnicalMetadata) && (
          <ExtractedDetails fields={fields.filter(isTechnicalMetadata)} title="More extracted details" />
        )}
      </div>
    </section>
  )
}
