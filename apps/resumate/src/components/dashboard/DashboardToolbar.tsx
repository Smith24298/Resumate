import { Grid2X2, List, Search } from 'lucide-react'
import type { ViewMode } from '../../data/viewPreference'
import { cn } from '../../lib/cn'

export type SortMode = 'updated' | 'created' | 'title'

export interface DashboardToolbarProps {
  query: string
  onQueryChange: (value: string) => void
  sort: SortMode
  onSortChange: (value: SortMode) => void
  view: ViewMode
  onViewChange: (value: ViewMode) => void
}

export function DashboardToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  view,
  onViewChange,
}: DashboardToolbarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <label className="relative flex-1">
        <span className="sr-only">Search resumes by title</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary-text" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search resumes"
          className="w-full rounded-md border border-border-hairline bg-pure-white py-2 pl-9 pr-3 text-sm text-main-text placeholder:text-secondary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        />
      </label>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-secondary-text">
          <span>Sort</span>
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortMode)}
            aria-label="Sort resumes"
            className="rounded-md border border-border-hairline bg-pure-white px-2 py-2 text-sm text-main-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
          >
            <option value="updated">Last edited</option>
            <option value="created">Created</option>
            <option value="title">Title A-Z</option>
          </select>
        </label>
        <div className="inline-flex rounded-md border border-border-hairline bg-pure-white p-0.5" role="group" aria-label="View mode">
          {([
            { value: 'grid', label: 'Grid view', icon: Grid2X2 },
            { value: 'list', label: 'List view', icon: List },
          ] as const).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => onViewChange(value)}
              aria-label={label}
              aria-pressed={view === value}
              className={cn(
                'rounded p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                view === value
                  ? 'bg-soft-mint text-primary-teal'
                  : 'text-secondary-text hover:text-primary-teal',
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
