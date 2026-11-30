import { differenceInSeconds, formatDistanceToNow } from 'date-fns'

function toDate(value: string | Date): Date {
  return typeof value === 'string' ? new Date(value) : value
}

/** "Edited just now" for fresh edits, otherwise date-fns' "3 hours ago". */
export function editedLabel(value: string | Date): string {
  const date = toDate(value)
  const seconds = Math.abs(differenceInSeconds(new Date(), date))
  if (seconds < 60) return 'just now'
  return formatDistanceToNow(date, { addSuffix: true })
}

/** Compact save status: "Saved just now" / "Saved 2m ago" / "Saved 3h ago". */
export function savedLabel(value: Date): string {
  const seconds = Math.abs(differenceInSeconds(new Date(), value))
  if (seconds < 60) return 'Saved just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `Saved ${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Saved ${hours}h ago`
  return `Saved ${Math.floor(hours / 24)}d ago`
}
