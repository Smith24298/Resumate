import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActiveRepository } from '../../data/activeRepository'
import { createSampleDocument } from '../../data/seed'
import type { ResumeRepository, ResumeSummary } from '../../data/repository'
import type { ResumeDocument } from '../../model/schema'
import { AUTOSAVE_DEBOUNCE_MS, useDocumentStore } from '../documentStore'

const summary: ResumeSummary = {
  id: 'resume-1',
  title: 'Draft',
  templateId: 'classic',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  sectionCount: 7,
}

function mockRepository(
  document: ResumeDocument,
  save: ResumeRepository['save'],
): ResumeRepository {
  return {
    list: async () => [summary],
    get: async () => document,
    create: async () => ({ ...document, id: 'resume-1' }),
    save,
    rename: async () => summary,
    duplicate: async () => ({ ...document, id: 'resume-2' }),
    remove: async () => undefined,
    restore: async () => undefined,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('editor autosave', () => {
  it('debounces changes and saves once after the last edit', async () => {
    const document = createSampleDocument('Draft')
    const save = vi.fn().mockResolvedValue(summary)
    setActiveRepository(mockRepository(document, save))
    await useDocumentStore.getState().loadResume('resume-1')

    useDocumentStore.getState().setDocumentTitle('First edit')
    useDocumentStore.getState().setDocumentTitle('Final edit')
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS - 1)
    expect(save).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(save).toHaveBeenCalledTimes(1)
    expect((save.mock.calls[0][1] as ResumeDocument).meta.title).toBe('Final edit')
    expect(useDocumentStore.getState().saveStatus).toBe('saved')
  })

  it('queues the latest edit when one save is already in flight', async () => {
    const document = createSampleDocument('Draft')
    let finishFirstSave: (value: ResumeSummary) => void = () => undefined
    const save = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<ResumeSummary>((resolve) => {
          finishFirstSave = resolve
        }),
      )
      .mockResolvedValue(summary)
    setActiveRepository(mockRepository(document, save))
    await useDocumentStore.getState().loadResume('resume-1')

    useDocumentStore.getState().setDocumentTitle('During save')
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS)
    expect(save).toHaveBeenCalledTimes(1)

    useDocumentStore.getState().setDocumentTitle('Queued latest')
    finishFirstSave(summary)
    await vi.advanceTimersByTimeAsync(0)

    expect(save).toHaveBeenCalledTimes(2)
    expect((save.mock.calls[1][1] as ResumeDocument).meta.title).toBe('Queued latest')
  })

  it('keeps edits in memory on failure and retries on demand', async () => {
    const document = createSampleDocument('Draft')
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error('Simulated save failure'))
      .mockResolvedValue(summary)
    setActiveRepository(mockRepository(document, save))
    await useDocumentStore.getState().loadResume('resume-1')

    useDocumentStore.getState().setDocumentTitle('Keep this edit')
    await vi.advanceTimersByTimeAsync(AUTOSAVE_DEBOUNCE_MS)

    expect(useDocumentStore.getState().saveStatus).toBe('error')
    expect(useDocumentStore.getState().error).toContain('Simulated save failure')
    expect(useDocumentStore.getState().doc?.meta.title).toBe('Keep this edit')

    await useDocumentStore.getState().retrySave()
    expect(save).toHaveBeenCalledTimes(2)
    expect(useDocumentStore.getState().saveStatus).toBe('saved')
  })

  it('flushes a pending debounce before leaving the editor', async () => {
    const document = createSampleDocument('Draft')
    const save = vi.fn().mockResolvedValue(summary)
    setActiveRepository(mockRepository(document, save))
    await useDocumentStore.getState().loadResume('resume-1')

    useDocumentStore.getState().setDocumentTitle('Saved on exit')
    await useDocumentStore.getState().flushSave()

    expect(save).toHaveBeenCalledTimes(1)
    expect((save.mock.calls[0][1] as ResumeDocument).meta.title).toBe('Saved on exit')
  })
})
