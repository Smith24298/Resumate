import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

export function useInView<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  const reducedMotion = useReducedMotion()
  const supported =
    typeof window !== 'undefined' && 'IntersectionObserver' in window

  useEffect(() => {
    if (reducedMotion || !supported) return

    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [reducedMotion, supported])

  return { ref, inView: reducedMotion || !supported || inView }
}
