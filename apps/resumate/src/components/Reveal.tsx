import type { ReactNode } from 'react'
import { useInView } from '../hooks/useInView'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { cn } from '../lib/cn'

type RevealProps = {
  children: ReactNode
  className?: string
  delayMs?: number
}

export function Reveal({ children, className, delayMs = 0 }: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>()
  const reducedMotion = useReducedMotion()

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={cn(
        'transition-[transform,opacity] duration-[380ms] ease-surface-enter motion-reduce:transition-none',
        reducedMotion || inView ? 'translate-y-0' : 'translate-y-2.5',
        className,
      )}
    >
      {children}
    </div>
  )
}
