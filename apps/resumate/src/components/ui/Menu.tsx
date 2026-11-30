import { useEffect, useId, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  destructive?: boolean
}

export interface MenuProps {
  label: string
  items: MenuItem[]
  className?: string
}

export function Menu({ label, items, className }: MenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <div className={cn('relative', className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.stopPropagation()
          event.preventDefault()
          setOpen((value) => !value)
        }}
        className="rounded p-1.5 text-secondary-text hover:bg-soft-mint hover:text-primary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <span aria-hidden="true" className="block text-lg leading-none">
          ⋯
        </span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" aria-hidden="true" onClick={() => setOpen(false)} />
          <div
            id={menuId}
            role="menu"
            aria-label={label}
            className="absolute right-0 top-full z-30 mt-1 w-44 overflow-hidden rounded-lg border border-border-hairline bg-pure-white py-1 shadow-paper"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={(event) => {
                  event.stopPropagation()
                  setOpen(false)
                  item.onSelect()
                }}
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-soft-mint focus-visible:outline-none focus-visible:bg-soft-mint',
                  item.destructive ? 'text-red-600' : 'text-main-text hover:text-primary-teal',
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
