import { useState, type DragEvent } from 'react'
import { FileJson, FileUp, Upload } from 'lucide-react'
import { formatMigrationIssues, migrateDocument } from '../../model/migrate'
import type { ResumeDocument } from '../../model/schema'

export interface ImportDropzoneProps {
  onImported: (document: ResumeDocument) => Promise<void>
  onFileImported?: (file: File) => Promise<void>
  accept?: string
  title?: string
  hint?: string
  kindLabel?: string
  busyLabel?: string
}

async function readFile(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Could not read this file'))
    reader.readAsText(file)
  })
}

export function ImportDropzone({
  onImported,
  onFileImported,
  accept = 'application/json,.json',
  title = 'Choose a JSON file or drop it here',
  hint = 'A new resume is created; nothing is overwritten.',
  kindLabel = 'Exported Resumate documents use schema version 1.',
  busyLabel = 'Importing...',
}: ImportDropzoneProps) {
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setErrors([])
    setBusy(true)
    try {
      if (onFileImported) {
        await onFileImported(file)
        return
      }

      let parsed: unknown
      try {
        parsed = JSON.parse(await readFile(file))
      } catch {
        setErrors(['This file is not valid JSON. Check the file and try again.'])
        return
      }

      const result = migrateDocument(parsed)
      if (!result.ok) {
        setErrors([result.message, ...formatMigrationIssues(result.issues)])
        return
      }
      await onImported(result.document)
    } catch (cause) {
      setErrors([cause instanceof Error ? cause.message : 'Could not import this file'])
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    void handleFile(event.dataTransfer.files[0])
  }

  return (
    <div>
      <label
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center transition-colors ${
          dragging ? 'border-primary-teal bg-soft-mint' : 'border-border-hairline bg-warm-off-white'
        }`}
      >
        {onFileImported ? <FileUp className="h-5 w-5 text-primary-teal" /> : <Upload className="h-5 w-5 text-primary-teal" />}
        <span className="font-headline text-sm font-semibold text-deep-evergreen">
          {busy ? busyLabel : title}
        </span>
        <span className="text-xs text-secondary-text">{hint}</span>
        <input
          type="file"
          accept={accept}
          className="sr-only"
          disabled={busy}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </label>
      {errors.length > 0 && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3" role="alert">
          <p className="text-xs font-semibold text-red-800">Could not import this file:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-red-700">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-secondary-text">
        <FileJson className="h-3.5 w-3.5" />
        {kindLabel}
      </p>
    </div>
  )
}
