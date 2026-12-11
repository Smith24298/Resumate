import { ApiResumeRepository } from './apiRepository'
import type { ResumeRepository } from './repository'

export const defaultRepository = new ApiResumeRepository()

/**
 * Single repository instance shared by React providers and the Zustand autosave
 * store. Swapping it keeps both consumers pointed at the same implementation.
 */
export let activeRepository: ResumeRepository = defaultRepository

export function setActiveRepository(repository: ResumeRepository): void {
  activeRepository = repository
}
