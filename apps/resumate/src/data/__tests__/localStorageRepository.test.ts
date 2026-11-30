import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  configureRepositoryDelay,
  DOCUMENT_KEY_PREFIX,
  LocalStorageRepository,
  PURGE_AFTER_DAYS,
  SUMMARY_KEY,
} from '../localStorageRepository'
import { uniqueTitle } from '../repository'

beforeEach(() => {
  window.localStorage.clear()
  configureRepositoryDelay(0)
})

function storedSummaries(): Array<{ id: string; title: string; updatedAt: string; deletedAt?: string }> {
  return JSON.parse(window.localStorage.getItem(SUMMARY_KEY) ?? '[]') as Array<{
    id: string
    title: string
    updatedAt: string
    deletedAt?: string
  }>
}

describe('LocalStorageRepository', () => {
  it('creates, lists, and reads a document', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ from: 'sample', title: 'My resume' })

    expect(created.id).toBeTruthy()
    expect(created.meta.title).toBe('My resume')
    expect(await repository.list()).toMatchObject([{ title: 'My resume', sectionCount: 7 }])
    expect((await repository.get(created.id))?.meta.title).toBe('My resume')
  })

  it('orders the list by most recently edited first', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const repository = new LocalStorageRepository()
    await repository.create({ title: 'Older' })
    vi.setSystemTime(new Date('2026-01-02T00:00:00Z'))
    await repository.create({ title: 'Newer' })

    expect((await repository.list()).map((summary) => summary.title)).toEqual(['Newer', 'Older'])
    vi.useRealTimers()
  })

  it('saves a document and updates its timestamp', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Draft' })
    const before = storedSummaries()[0].updatedAt

    vi.setSystemTime(new Date('2026-01-01T00:05:00Z'))
    const updated = await repository.save(created.id, {
      ...created,
      meta: { title: 'Draft edited' },
    })

    expect(updated.updatedAt).toBe('2026-01-01T00:05:00.000Z')
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(before))
    expect((await repository.get(created.id))?.meta.title).toBe('Draft edited')
    vi.useRealTimers()
  })

  it('renames and duplicates into a new id and title', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Original' })

    await repository.rename(created.id, 'Renamed')
    expect((await repository.list())[0].title).toBe('Renamed')
    expect((await repository.get(created.id))?.meta.title).toBe('Renamed')

    const copy = await repository.duplicate(created.id)
    expect(copy.id).not.toBe(created.id)
    expect(copy.meta.title).toBe('Renamed (copy)')
    expect(await repository.list()).toHaveLength(2)
  })

  it('hides deleted resumes and restores them', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Temporary' })

    await repository.remove(created.id)
    expect(await repository.list()).toHaveLength(0)
    expect(await repository.get(created.id)).toBeNull()

    await repository.restore(created.id)
    expect((await repository.list())[0].title).toBe('Temporary')
  })

  it('purges resumes deleted more than 30 days ago on start', async () => {
    const repository = new LocalStorageRepository()
    const created = await repository.create({ title: 'Old delete' })
    const summaries = storedSummaries()
    summaries[0].deletedAt = new Date(
      Date.now() - (PURGE_AFTER_DAYS + 1) * 24 * 60 * 60 * 1000,
    ).toISOString()
    window.localStorage.setItem(SUMMARY_KEY, JSON.stringify(summaries))
    window.localStorage.setItem(`${DOCUMENT_KEY_PREFIX}${created.id}`, '{"schemaVersion":1}')

    new LocalStorageRepository()

    expect(await repository.list()).toHaveLength(0)
    expect(window.localStorage.getItem(`${DOCUMENT_KEY_PREFIX}${created.id}`)).toBeNull()
  })
})

describe('uniqueTitle', () => {
  it('numbers new titles without overwriting an existing one', () => {
    expect(uniqueTitle('Untitled resume', [])).toBe('Untitled resume')
    expect(uniqueTitle('Untitled resume', ['Untitled resume'])).toBe('Untitled resume 2')
    expect(uniqueTitle('Untitled resume', ['Untitled resume', 'Untitled resume 2'])).toBe(
      'Untitled resume 3',
    )
  })
})
