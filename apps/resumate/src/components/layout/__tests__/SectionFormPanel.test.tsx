import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SectionFormPanel } from '../SectionFormPanel'
import { setActiveRepository } from '../../../data/activeRepository'
import { createSampleDocument, cloneDocument } from '../../../data/seed'
import type { ResumeRepository, ResumeSummary } from '../../../data/repository'
import { useDocumentStore } from '../../../store/documentStore'

const summary: ResumeSummary = {
  id: 'resume-1',
  title: 'JSON sync test',
  templateId: 'classic',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:01:00.000Z',
  sectionCount: 7,
}

const repository: ResumeRepository = {
  list: async () => [summary],
  get: async () => createSampleDocument('JSON sync test'),
  create: async () => ({ ...createSampleDocument('JSON sync test'), id: 'resume-1' }),
  save: async () => summary,
  rename: async () => summary,
  duplicate: async () => ({ ...createSampleDocument('JSON sync test'), id: 'resume-2' }),
  remove: async () => undefined,
}

function loadSample() {
  const document = cloneDocument(createSampleDocument('JSON sync test'))
  useDocumentStore.setState({
    status: 'ready',
    doc: document,
    saveStatus: 'saved',
    lastSavedAt: null,
    error: null,
    selectedSectionId: document.sections[0]?.id ?? null,
    history: [],
    future: [],
    validationErrors: {},
  })
  return document
}

beforeEach(() => {
  vi.useFakeTimers()
  setActiveRepository(repository)
  loadSample()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('SectionFormPanel Form/JSON synchronization', () => {
  it('applies valid JSON to the canonical document and back to the form', () => {
    render(<SectionFormPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'JSON editing mode' }))
    const header = useDocumentStore.getState().doc?.sections[0]
    if (!header || header.shape !== 'header') throw new Error('Expected header section')

    const textarea = screen.getByLabelText('Personal Info section JSON')
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify(
          {
            ...header,
            data: { ...header.data, fullName: 'JSON Updated Name' },
          },
          null,
          2,
        ),
      },
    })

    expect(useDocumentStore.getState().doc?.sections[0].data).toMatchObject({
      fullName: 'JSON Updated Name',
    })
    expect(screen.getByText('Valid JSON · synced')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Form editing mode' }))
    expect(screen.getByLabelText(/Full Name/)).toHaveValue('JSON Updated Name')
  })

  it('reflects form edits in the JSON editor', () => {
    render(<SectionFormPanel />)

    fireEvent.change(screen.getByLabelText(/Full Name/), {
      target: { value: 'Form Updated Name' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'JSON editing mode' }))

    const textarea = screen.getByLabelText(
      'Personal Info section JSON',
    ) as HTMLTextAreaElement
    expect(JSON.parse(textarea.value).data.fullName).toBe('Form Updated Name')
  })

  it('keeps the last valid document when the JSON has a syntax error', () => {
    render(<SectionFormPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON editing mode' }))

    const before = cloneDocument(useDocumentStore.getState().doc!)
    const textarea = screen.getByLabelText('Personal Info section JSON')
    fireEvent.change(textarea, { target: { value: '{ "id": ' } })

    expect(useDocumentStore.getState().doc).toEqual(before)
    expect(screen.getByText('Invalid JSON syntax')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('JSON syntax error')
  })

  it('keeps the last valid document when the JSON fails schema validation', () => {
    render(<SectionFormPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON editing mode' }))

    const header = useDocumentStore.getState().doc?.sections[0]
    if (!header) throw new Error('Expected header section')
    const before = cloneDocument(useDocumentStore.getState().doc!)
    const textarea = screen.getByLabelText('Personal Info section JSON')

    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({ ...header, shape: 'entries', data: { links: [] } }),
      },
    })

    expect(useDocumentStore.getState().doc).toEqual(before)
    expect(screen.getByText('Resume schema error')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('Resume schema validation error')
  })

  it('shows field-level warnings without blocking a valid structure', () => {
    render(<SectionFormPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'JSON editing mode' }))

    const header = useDocumentStore.getState().doc?.sections[0]
    if (!header || header.shape !== 'header') throw new Error('Expected header section')

    const textarea = screen.getByLabelText('Personal Info section JSON')
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify(
          { ...header, data: { ...header.data, email: 'not-an-email' } },
          null,
          2,
        ),
      },
    })

    expect(screen.getByText('Valid JSON · 1 warning')).toBeVisible()
    expect(screen.getByText(/Enter a valid email address/)).toBeVisible()
    expect(useDocumentStore.getState().doc?.sections[0].data).toMatchObject({
      email: 'not-an-email',
    })
  })
})
