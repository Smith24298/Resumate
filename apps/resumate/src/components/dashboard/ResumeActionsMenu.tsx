import { useNavigate } from 'react-router-dom'
import { Copy, Download, FolderOpen, Pencil, Trash2 } from 'lucide-react'
import { PATHS } from '../../lib/routes'
import type { ResumeSummary } from '../../data/repository'
import { Menu } from '../ui/Menu'

export interface ResumeActionsMenuProps {
  summary: ResumeSummary
  onRename: () => void
  onDuplicate: () => void
  onExport: () => void
  onDelete: () => void
}

export function ResumeActionsMenu({
  summary,
  onRename,
  onDuplicate,
  onExport,
  onDelete,
}: ResumeActionsMenuProps) {
  const navigate = useNavigate()

  return (
    <Menu
      label={`Actions for ${summary.title}`}
      items={[
        {
          label: 'Open',
          icon: <FolderOpen className="h-3.5 w-3.5" />,
          onSelect: () => navigate(PATHS.resume(summary.id)),
        },
        { label: 'Rename', icon: <Pencil className="h-3.5 w-3.5" />, onSelect: onRename },
        { label: 'Duplicate', icon: <Copy className="h-3.5 w-3.5" />, onSelect: onDuplicate },
        { label: 'Export JSON', icon: <Download className="h-3.5 w-3.5" />, onSelect: onExport },
        {
          label: 'Delete',
          icon: <Trash2 className="h-3.5 w-3.5" />,
          onSelect: onDelete,
          destructive: true,
        },
      ]}
    />
  )
}
