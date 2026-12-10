import type { ReviewField } from '../../types/resumeImport'

interface ReviewFieldEditorProps {
  field: ReviewField
  onChange: (value: ReviewField['value']) => void
  disabled?: boolean
}

export function ReviewFieldEditor({
  field,
  onChange,
  disabled = false,
}: ReviewFieldEditorProps) {
  const isLongString =
    typeof field.value === 'string' && (field.value.length > 60 || field.value.includes('\n'))

  const handleChange = (value: ReviewField['value']) => {
    onChange(value)
  }

  // String input
  if (field.value_type === 'string' || field.value_type === 'date') {
    if (isLongString && field.value_type === 'string') {
      return (
        <textarea
          value={typeof field.value === 'string' ? field.value : ''}
          onChange={(e) => handleChange(e.target.value)}
          disabled={disabled || !field.editable}
          rows={4}
          className="w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text focus:outline-none focus:ring-1 focus:ring-primary-teal disabled:bg-warm-off-white disabled:text-secondary-text"
          placeholder={isLongString ? 'Enter text…' : ''}
        />
      )
    }
    return (
      <input
        type={field.value_type === 'date' ? 'text' : 'text'}
        value={
          field.value === null || field.value === undefined
            ? ''
            : typeof field.value === 'string' || typeof field.value === 'number'
              ? String(field.value)
              : ''
        }
        onChange={(e) => handleChange(e.target.value)}
        disabled={disabled || !field.editable}
        className="w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text focus:outline-none focus:ring-1 focus:ring-primary-teal disabled:bg-warm-off-white disabled:text-secondary-text"
        placeholder={field.label}
      />
    )
  }

  // Number input
  if (field.value_type === 'number') {
    const n =
      typeof field.value === 'number' ? field.value : field.value === null ? '' : Number(field.value)
    return (
      <input
        type="number"
        value={Number.isFinite(n) ? n : ''}
        onChange={(e) => {
          const v = e.target.value === '' ? null : Number(e.target.value)
          handleChange(Number.isFinite(v) ? v : e.target.value)
        }}
        disabled={disabled || !field.editable}
        className="w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text focus:outline-none focus:ring-1 focus:ring-primary-teal disabled:bg-warm-off-white disabled:text-secondary-text"
      />
    )
  }

  // Boolean input
  if (field.value_type === 'boolean') {
    return (
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={Boolean(field.value)}
          onChange={(e) => handleChange(e.target.checked)}
          disabled={disabled || !field.editable}
          className="rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
        />
        <span className="text-sm text-main-text">{field.value ? 'Yes' : 'No'}</span>
      </label>
    )
  }

  // List input (textarea, one item per line)
  if (field.value_type === 'list') {
    const lines =
      Array.isArray(field.value)
        ? field.value.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n')
        : ''
    return (
      <textarea
        value={lines}
        onChange={(e) => {
          const items = e.target.value
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
          handleChange(items)
        }}
        disabled={disabled || !field.editable}
        rows={4}
        className="w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text focus:outline-none focus:ring-1 focus:ring-primary-teal disabled:bg-warm-off-white disabled:text-secondary-text"
        placeholder="One item per line"
      />
    )
  }

  // Object / null: read-only display
  return (
    <div className="w-full rounded-md border border-border-hairline bg-warm-off-white px-3 py-2 text-sm text-secondary-text">
      {typeof field.value === 'string' ? field.value : JSON.stringify(field.value)}
    </div>
  )
}
