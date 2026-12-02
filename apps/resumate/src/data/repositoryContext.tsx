import { useMemo, type ReactNode } from 'react'
import { defaultRepository, setActiveRepository } from './activeRepository'
import { RepositoryContext } from './repositoryContextCore'
import type { ResumeRepository } from './repository'

export interface RepositoryProviderProps {
  children: ReactNode
  repository?: ResumeRepository
}

export function RepositoryProvider({ children, repository = defaultRepository }: RepositoryProviderProps) {
  const value = useMemo(() => ({ repository }), [repository])

  // The Zustand store owns autosave timers, so it receives the same instance.
  setActiveRepository(repository)

  return <RepositoryContext.Provider value={value}>{children}</RepositoryContext.Provider>
}
