import { ChevronDown, ChevronRight, FileText } from 'lucide-react'
import { useState } from 'react'
import type { ReviewField } from '../../types/resumeImport'

interface ExtractedDetailsProps {
  fields: ReviewField[]
  title?: string
}

export function ExtractedDetails({ fields, title = 'More extracted details' }: ExtractedDetailsProps) {
  const [open, setOpen] = useState(false)

  const complexFields = fields.filter((f) => f.value_type === 'object' || f.value_type === 'list')
  const rawFields = fields.filter(
    (f) =>
      f.key.startsWith('location_') ||
      f.key === 'accreditation_raw' ||
      f.key.startsWith('unknown_'),
  )

  const hasDetails = complexFields.length > 0 || rawFields.length > 0
  if (!hasDetails) return null

  return (
    <details
      className="mt-4 rounded-lg border border-border-hairline bg-warm-off-white/50"
      open={open}
      onToggle={() => setOpen((prev) => !prev)}
    >
      <summary
        className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer list-none select-none"
        onClick={(e) => {
          e.preventDefault()
          setOpen((prev) => !prev)
        }}
      >
        <span className="text-xs font-medium text-secondary-text">
          {title}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-secondary-text shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-secondary-text shrink-0" />
        )}
      </summary>

      <div className="px-3 py-3 space-y-3">
        {complexFields.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-secondary-text font-medium">
              Structured values
            </p>
            {complexFields.map((field) => (
              <div
                key={field.id}
                className="rounded border border-border-hairline bg-pure-white p-2"
              >
                <div className="flex items-start gap-2">
                  <FileText className="h-3.5 w-3.5 text-secondary-text shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-deep-evergreen">{field.label}</p>
                    <pre className="mt-1 max-h-32 overflow-auto rounded bg-warm-off-white p-2 text-[10px] text-main-text whitespace-pre-wrap break-all">
                      {JSON.stringify(field.value, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {(rawFields.length > 0 || complexFields.length > 0) && (
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-wider text-secondary-text font-medium">
              Original extracted values
            </p>
            {[
              ...complexFields.filter((f) => f.original_value !== undefined && f.original_value !== null),
              ...rawFields,
            ].map((field) => (
              <div key={field.id} className="rounded border border-border-hairline bg-pure-white p-2">
                <div className="flex items-start gap-2">
                  <FileText className="h-3.5 w-3.5 text-secondary-text shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-deep-evergreen">{field.label}</p>
                    <pre className="mt-1 max-h-32 overflow-auto rounded bg-warm-off-white p-2 text-[10px] text-main-text whitespace-pre-wrap break-all">
                      {JSON.stringify(field.original_value, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </details>
  )
}
