import type { AuthNotice } from '../../context/authContext'
import { useAuth } from '../../hooks/useAuth'
import { cn } from '../../lib/cn'
import { Icon } from '../Icon'

const TONE_CLASS: Record<AuthNotice['tone'], string> = {
  info: 'bg-light-surface-container-low border-border-hairline text-main-text',
  success: 'bg-soft-mint border-primary-teal/40 text-on-soft-mint',
  error: 'bg-amber-container border-amber-accent/40 text-on-amber-container',
}

const TONE_ICON: Record<AuthNotice['tone'], string> = {
  info: 'info',
  success: 'check_circle',
  error: 'error',
}

export function AuthNoticeBanner() {
  const { notice, clearNotice } = useAuth()

  if (!notice) return null

  return (
    <div
      role={notice.tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={cn(
        'p-gutter-md rounded-md border flex items-start gap-2.5',
        TONE_CLASS[notice.tone],
      )}
    >
      <Icon name={TONE_ICON[notice.tone]} className="text-title-md shrink-0 mt-0.5" />
      <div className="flex flex-col gap-0.5 flex-1">
        <span className="font-body text-body-sm">{notice.message}</span>
      </div>
      <button
        type="button"
        onClick={clearNotice}
        aria-label="Dismiss message"
        className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <Icon name="close" className="text-body-md" />
      </button>
    </div>
  )
}
