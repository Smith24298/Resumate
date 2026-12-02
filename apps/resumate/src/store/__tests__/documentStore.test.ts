import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActiveRepository } from '../../data/activeRepository'
import { createSampleDocument } from '../../data/seed'
import type { ResumeRepository, ResumeSummary } from '../../data/repository'
import { createSectionFromPreset } from '../../model/presets'
import { useDocumentStore } from '../documentStore'

const document = createSampleDocument('Test resume')
const summary: ResumeSummary = {
  id: 'resume-1',
  title: 'Test resume',
  templateId: 'classic',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  sectionCount: document.sections.length,
}

const repository: ResumeRepository = {
  list: async () => [summary],
  get: async () => document,
  create: async () => ({ ...document, id: 'resume-1' }),
  save: async () => summary,
  rename: async () => summary,
  duplicate: async () => ({ ...document, id: 'resume-2' }),
  remove: async () => undefined,
}

beforeEach(async () => {
  vi.useFakeTimers()
  setActiveRepository(repository)
  await useDocumentStore.getState().loadResume('resume-1')
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('documentStore', () => {
  it('adds a section and supports undo/redo', () => {
    const startCount = useDocumentStore.getState().doc?.sections.length ?? 0
    const section = createSectionFromPreset('skills', { title: 'Extra Skills' })

    useDocumentStore.getState().addSection(section)
    expect(useDocumentStore.getState().doc?.sections).toHaveLength(startCount + 1)
    expect(useDocumentStore.getState().history).toHaveLength(1)

    useDocumentStore.getState().undo()
    expect(useDocumentStore.getState().doc?.sections).toHaveLength(startCount)
    expect(useDocumentStore.getState().future).toHaveLength(1)

    useDocumentStore.getState().redo()
    expect(useDocumentStore.getState().doc?.sections).toHaveLength(startCount + 1)
    expect(useDocumentStore.getState().history).toHaveLength(1)
  })

  it('keeps at most 50 history entries', () => {
    for (let index = 0; index < 60; index += 1) {
      useDocumentStore.getState().setDocumentTitle(`Draft ${index}`)
    }
    expect(useDocumentStore.getState().history).toHaveLength(50)
  })

  it('replaces a whole section from JSON and keeps the selection in sync', () => {
    const header = useDocumentStore.getState().doc?.sections[0]
    if (!header || header.shape !== 'header') throw new Error('Expected header section')

    const result = useDocumentStore.getState().replaceSection(header.id, {
      ...header,
      id: 'header-renamed',
      title: 'Contact',
      data: { ...header.data, fullName: 'JSON Updated', customField: 'kept' },
    })

    expect(result).toEqual({ ok: true })
    const updated = useDocumentStore
      .getState()
      .doc?.sections.find((section) => section.id === 'header-renamed')
    expect(updated?.title).toBe('Contact')
    expect(updated?.data).toMatchObject({ fullName: 'JSON Updated', customField: 'kept' })
    expect(useDocumentStore.getState().selectedSectionId).toBe('header-renamed')
  })

  it('rejects a JSON section id that collides with another section', () => {
    const sections = useDocumentStore.getState().doc?.sections ?? []
    const header = sections[0]
    const experience = sections[2]
    if (!header || header.shape !== 'header' || !experience) {
      throw new Error('Expected header and experience sections')
    }

    const result = useDocumentStore.getState().replaceSection(header.id, {
      ...header,
      id: experience.id,
    })

    expect(result.ok).toBe(false)
    expect(useDocumentStore.getState().doc?.sections[0].id).toBe(header.id)
  })

  it('records field-level errors in the navigator error map', () => {
    const header = useDocumentStore.getState().doc?.sections[0]
    if (!header || header.shape !== 'header') throw new Error('Expected header section')

    useDocumentStore.getState().updateSection(header.id, (section) =>
      section.shape === 'header'
        ? { ...section, data: { ...section.data, email: 'not-an-email' } }
        : section,
    )

    expect(useDocumentStore.getState().validationErrors[header.id]).toContain(
      'Enter a valid email address',
    )
  })
})
