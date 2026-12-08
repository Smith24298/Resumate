import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileJson, FilePlus2, Sparkles } from 'lucide-react'
import { useRepository } from '../../data/repositoryContextCore'
import { PATHS } from '../../lib/routes'
import type { ResumeDocument } from '../../model/schema'
import { Dialog } from '../ui/Dialog'
import { useToast } from '../ui/toastContext'
import { ImportDropzone } from './ImportDropzone'
import { cn } from '../../lib/cn'

type Choice = 'blank' | 'sample' | 'import'

export interface NewResumeDialogProps {
  open: boolean
  onClose: () => void
  initialChoice?: Choice
}

export function NewResumeDialog({ open, onClose, initialChoice }: NewResumeDialogProps) {
  const { repository } = useRepository()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [choice, setChoice] = useState<Choice | null>(initialChoice ?? null)
  const [title, setTitle] = useState('untitled resume')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setChoice(null)
    setTitle('untitled resume')
    setError(null)
  }

  const close = () => {
    if (busy) return
    reset()
    onClose()
  }

  const openResume = (id: string, message: string) => {
    showToast({ message })
    reset()
    onClose()
    navigate(PATHS.resume(id))
  }

  const create = async () => {
    if (!choice || choice === 'import' || busy) return
    setBusy(true)
    setError(null)
    try {
      const document = await repository.create({
        from: choice,
        title: title.trim() || undefined,
      })
      openResume(document.id, 'Resume created')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create this resume')
    } finally {
      setBusy(false)
    }
  }

  const imported = async (document: ResumeDocument) => {
    setBusy(true)
    setError(null)
    try {
      const created = await repository.create({
        from: document,
        title: title.trim() || undefined,
      })
      openResume(created.id, 'Resume imported')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not import this resume')
    } finally {
      setBusy(false)
    }
  }

  const options: Array<{ id: Choice; title: string; description: string; icon: typeof FilePlus2 }> = [
    { id: 'blank', title: 'Blank', description: 'Only a personal-info section.', icon: FilePlus2 },
    { id: 'sample', title: 'Start with sample', description: 'Explore the editor with sample content.', icon: Sparkles },
    { id: 'import', title: 'Import from JSON', description: 'Create a new resume from a file.', icon: FileJson },
  ]

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New resume"
      description="Choose how you would like to begin."
    >
      <label className="block">
        <span className="text-xs font-medium text-secondary-text">Title (optional)</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Untitled resume"
          className="mt-1 w-full rounded-md border border-border-hairline bg-pure-white px-3 py-2 text-sm text-main-text placeholder:text-secondary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        />
      </label>

      <div className="mt-4 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Creation option">
        {options.map(({ id, title: optionTitle, description, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={choice === id}
            onClick={() => {
              setChoice(id)
              setError(null)
            }}
            className={cn(
              'flex flex-col items-start gap-2 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
              choice === id
                ? 'border-primary-teal bg-soft-mint'
                : 'border-border-hairline bg-pure-white hover:border-primary-teal',
            )}
          >
            <Icon className="h-4 w-4 text-primary-teal" />
            <span className="font-headline text-sm font-semibold text-deep-evergreen">{optionTitle}</span>
            <span className="text-xs text-secondary-text">{description}</span>
          </button>
        ))}
      </div>

      {choice === 'import' ? (
        <div className="mt-4">
          <ImportDropzone onImported={imported} />
        </div>
      ) : (
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            className="rounded-md border border-border-hairline px-3 py-2 text-sm text-main-text hover:bg-soft-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void create()}
            disabled={!choice || busy}
            className="rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Creating...' : 'Create resume'}
          </button>
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}
