import { LocalStorageRepository } from './localStorageRepository'
import type { ResumeRepository } from './repository'

export const defaultRepository = new LocalStorageRepository()

/** Single repository instance shared by React providers and the Zustand autosave store. */
export let activeRepository: ResumeRepository = defaultRepository

export function setActiveRepository(repository: ResumeRepository): void {
  activeRepository = repository
}
