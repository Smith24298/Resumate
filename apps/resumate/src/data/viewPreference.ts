export type ViewMode = 'grid' | 'list'

const VIEW_KEY = 'resumate:view'

export function loadViewPreference(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

export function saveViewPreference(view: ViewMode): void {
  try {
    window.localStorage.setItem(VIEW_KEY, view)
  } catch {
    // View preference is cosmetic; storage failures must not break the page.
  }
}
