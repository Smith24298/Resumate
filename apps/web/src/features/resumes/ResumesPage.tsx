import { ResumesPanel } from './ResumesPanel'
import './editor.css'

export function ResumesPage() {
  return (
    <div className="editor">
      <header className="editor__header">
        <div className="editor__heading">
          <p className="dashboard__eyebrow">Workspace</p>
          <h1 className="editor__title">Your resumes</h1>
          <p className="editor__meta">
            Create, rename, and open documents in one place.
          </p>
        </div>
      </header>
      <ResumesPanel />
    </div>
  )
}
