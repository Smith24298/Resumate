import { createContext, useContext } from 'react'

export interface ToastInput {
  message: string
  actionLabel?: string
  onAction?: () => void
  durationMs?: number
}

export interface ToastItem {
  id: string
  message: string
  actionLabel?: string
  onAction?: () => void
}

export interface ToastContextValue {
  showToast: (toast: ToastInput) => string
}

export const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}
