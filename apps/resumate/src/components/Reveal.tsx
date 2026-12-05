import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type RevealProps = {
  children: ReactNode
  className?: string
  /** Stagger offset in milliseconds. */
  delayMs?: number
  /** Initial vertical offset in pixels. */
  distance?: number
}

/**
 * Shared scroll-reveal wrapper. Motion's `reducedMotion="user"` setting (see
 * LandingPage) removes the transform for visitors who ask for less motion.
 */
export function Reveal({ children, className, delayMs = 0, distance = 18 }: RevealProps) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15, margin: '0px 0px -60px 0px' }}
      transition={{
        duration: 0.62,
        delay: delayMs / 1000,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  )
}
