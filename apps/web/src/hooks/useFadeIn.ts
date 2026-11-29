import { useEffect, useRef, useState } from 'react'

function shouldStartVisible(): boolean {
  if (typeof window === 'undefined') return true

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return Boolean(reduced) || !('IntersectionObserver' in window)
}

/**
 * Reveals an element once when it scrolls into view.
 * Without IntersectionObserver (or with reduced motion), content is visible.
 */
export function useFadeIn(threshold = 0.1) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(shouldStartVisible)

  useEffect(() => {
    if (visible) return

    const element = ref.current
    if (!element) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [threshold, visible])

  return { ref, visible }
}
