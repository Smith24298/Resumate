import { createContext, useContext } from 'react'
import type { ResumeRepository } from './repository'

export interface RepositoryContextValue {
  repository: ResumeRepository
  setSimulateSaveFailure?: (enabled: boolean) => void
}

export const RepositoryContext = createContext<RepositoryContextValue | null>(null)

export function useRepository(): RepositoryContextValue {
  const value = useContext(RepositoryContext)
  if (!value) throw new Error('useRepository must be used inside RepositoryProvider')
  return value
}
