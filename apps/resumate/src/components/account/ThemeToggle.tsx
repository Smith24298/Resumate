import { useTheme } from '../../hooks/useTheme'

/** Small accessible light/dark/system control reused by account surfaces. */
export function ThemeToggle() {
  const { preference, setPreference, isSaving, error } = useTheme()
  const options: Array<{ value: 'light' | 'dark' | 'system'; label: string; icon: string }> = [
    { value: 'light', label: 'Light', icon: 'light_mode' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode' },
    { value: 'system', label: 'System', icon: 'contrast' },
  ]

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Appearance"
        className="inline-flex w-fit rounded-md border border-border-hairline bg-warm-off-white p-1"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={preference === option.value}
            disabled={isSaving}
            onClick={() => void setPreference(option.value)}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal disabled:cursor-wait disabled:opacity-60 ${
              preference === option.value
                ? 'bg-pure-white text-primary-teal shadow-xs'
                : 'text-secondary-text hover:text-deep-evergreen'
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              {option.icon}
            </span>
            {option.label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-xs text-amber-accent">
          {error}
        </p>
      )}
    </div>
  )
}
