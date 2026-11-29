import { useEffect, useState } from 'react'
import { routeFromHash, type AppRoute } from '../lib/routes'

export function useHashRoute(): { route: AppRoute; hash: string } {
  const [hash, setHash] = useState(() =>
    typeof window === 'undefined' ? '' : window.location.hash,
  )

  useEffect(() => {
    const handleHashChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return { route: routeFromHash(hash), hash }
}
