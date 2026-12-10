import { useState } from 'react'
import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react'
import type { ReviewEntry } from '../../types/resumeImport'
import { fieldDisplayValue, isTechnicalMetadata } from './importHelpers'

interface AdditionalInfoReviewProps {
  entry: ReviewEntry
  disabled: boolean
  onFieldSelect: (fieldId: string, selected: boolean) => void
}

export function AdditionalInfoReview({
  entry,
  disabled,
  onFieldSelect,
}: AdditionalInfoReviewProps) {
  const fields = entry.fields

  // Classify fields: hide rawText, redactedText, headshot from normal view
  const hiddenKeys = new Set(['rawText', 'redactedText', 'headshot'])
  const usefulFields = fields.filter((f) => !hiddenKeys.has(f.key.toLowerCase()) && !isTechnicalMetadata(f))
  const hiddenFields = fields.filter((f) => hiddenKeys.has(f.key.toLowerCase()))
  const technicalFields = fields.filter(isTechnicalMetadata)

  const [openAdvanced, setOpenAdvanced] = useState(false)

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm">
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-deep-evergreen">
              Additional information
            </h3>
            <p className="mt-1 text-xs text-secondary-text">
              Extracted fields that don't map to a standard section.
            </p>
          </div>
          {technicalFields.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Technical metadata preserved
            </span>
          )}
        </div>

        {usefulFields.length > 0 && (
          <div className="space-y-2">
            {usefulFields.map((field) => (
              <div
                key={field.id}
                className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border ${
                  field.selected
                    ? 'border-primary-teal bg-primary-teal/5 text-primary-teal'
                    : 'border-border-hairline bg-pure-white opacity-80'
                }`}
              >
                <span className="text-xs font-medium text-deep-evergreen">
                  {field.label}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-secondary-text truncate max-w-xs">
                    {fieldDisplayValue(field)}
                  </span>
                  <input
                    type="checkbox"
                    checked={field.selected}
                    onChange={(e) => onFieldSelect(field.id, e.target.checked)}
                    className="rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
                    aria-label={`Include ${field.label}`}
                    disabled={disabled}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {usefulFields.length === 0 && (
          <p className="text-sm text-secondary-text">
            No additional fields were extracted.
          </p>
        )}

        {(hiddenFields.length > 0 || technicalFields.length > 0) && (
          <div className="mt-4 rounded-lg border border-border-hairline bg-warm-off-white/50">
            <details
              className="border-b border-border-hairline"
              open={openAdvanced}
              onToggle={() => setOpenAdvanced((prev) => !prev)}
            >
              <summary
                className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer list-none select-none"
                onClick={(e) => {
                  e.preventDefault()
                  setOpenAdvanced((prev) => !prev)
                }}
              >
                <span className="text-xs font-medium text-secondary-text">
                  Advanced / technical extraction details
                </span>
                {openAdvanced ? (
                  <ChevronDown className="h-4 w-4 text-secondary-text shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-secondary-text shrink-0" />
                )}
              </summary>

              <div className="px-3 py-3 space-y-3">
                {hiddenFields.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                      Hidden from resume (not included in final document)
                    </p>
                    {hiddenFields.map((field) => (
                      <div
                        key={field.id}
                        className="rounded border border-border-hairline bg-pure-white p-2"
                      >
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-medium text-deep-evergreen">
                            {field.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <pre className="mt-1 max-h-24 overflow-auto rounded bg-warm-off-white p-2 text-[10px] text-main-text whitespace-pre-wrap break-all truncate">
                              {typeof field.value === 'string' ? field.value.slice(0, 200) : JSON.stringify(field.value).slice(0, 200)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                    <p className="mt-1 text-[10px] text-secondary-text">
                      Base64 images, raw text, and redacted text are preserved in the extraction
                      record but not included in your resume.
                    </p>
                  </div>
                )}

                {technicalFields.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-secondary-text font-medium mb-1">
                      Parser metadata
                    </p>
                    {technicalFields.map((field) => (
                      <div key={field.id} className="rounded border border-border-hairline bg-pure-white p-2">
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-medium text-deep-evergreen">
                            {field.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <pre className="mt-1 max-h-24 overflow-auto rounded bg-warm-off-white p-2 text-[10px] text-main-text whitespace-pre-wrap break-all truncate">
                              {JSON.stringify(field.value).slice(0, 200)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </details>
          </div>
        )}
      </div>
    </section>
  )
}
