import { cn } from '../lib/cn'

type IconProps = {
  name: string
  className?: string
  label?: string
}

export function Icon({ name, className, label }: IconProps) {
  return (
    <span
      className={cn('material-symbols-outlined', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {name}
    </span>
  )
}
