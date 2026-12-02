import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ToastProvider } from '../components/ui/ToastProvider'
import { RepositoryProvider } from '../data/repositoryContext'
import { createBlankDocument } from '../data/seed'
import { DashboardPage } from '../pages/DashboardPage'
import { EditorPage } from '../pages/EditorPage'
import type { ResumeDocument } from '../model/schema'
import { useDocumentStore } from '../store/documentStore'
import type { ResumeRecord } from '../lib/resumes/api'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeRecord(
  id: string,
  document: ResumeDocument,
  overrides: Partial<ResumeRecord> = {},
): ResumeRecord {
  return {
    id,
    title: document.meta.title,
    content: document as unknown as Record<string, unknown>,
    user_id: '22222222-2222-4222-8222-222222222222',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    ...overrides,
  }
}

/** Small in-memory stand-in for the five resume endpoints used by the UI. */
class FakeResumeBackend {
  readonly records: ResumeRecord[]
  readonly fetch: ReturnType<typeof vi.fn>

  constructor(records: ResumeRecord[] = []) {
    this.records = records
    this.fetch = vi.fn(async (input: unknown, init: RequestInit = {}) => {
      const url = String(input)
      const method = init.method ?? 'GET'
      const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}

      if (url === '/api/v1/resumes/' && method === 'GET') {
        return json(this.records)
      }
      if (url === '/api/v1/resumes/' && method === 'POST') {
        const created = makeRecord(
          `resume-${this.records.length + 1}`,
          body.content as unknown as ResumeDocument,
          { title: String(body.title), updated_at: '2026-01-03T00:00:00Z' },
        )
        this.records.unshift(created)
        return json(created, 201)
      }

      const id = decodeURIComponent(url.split('/').pop() ?? '')
      const index = this.records.findIndex((item) => item.id === id)
      if (index === -1) return json({ detail: 'Resume not found.' }, 404)

      if (method === 'GET') return json(this.records[index])
      if (method === 'PATCH') {
        this.records[index] = {
          ...this.records[index],
          ...(body.title === undefined ? {} : { title: String(body.title) }),
          ...(body.content === undefined
            ? {}
            : { content: body.content as Record<string, unknown> }),
          updated_at: '2026-01-04T00:00:00Z',
        }
        return json(this.records[index])
      }
      if (method === 'DELETE') {
        this.records.splice(index, 1)
        return new Response(null, { status: 204 })
      }

      return json({ detail: 'Method not allowed' }, 405)
    })
  }
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <DashboardPage /> },
      { path: '/resume/:id', element: <EditorPage /> },
    ],
    { initialEntries: [path] },
  )

  return {
    router,
    ...render(
      <RepositoryProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </RepositoryProvider>,
    ),
  }
}

beforeEach(() => {
  useDocumentStore.setState({
    status: 'idle',
    doc: null,
    saveStatus: 'saved',
    error: null,
    history: [],
    future: [],
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resume flows through the API repository', () => {
  it('creates a backend resume and opens it in the editor', async () => {
    const backend = new FakeResumeBackend()
    vi.stubGlobal('fetch', backend.fetch)

    const { router } = renderAt('/')
    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Start with sample/ }))

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/resume\//))
    expect(backend.records).toHaveLength(1)
    const id = router.state.location.pathname.split('/').pop() ?? ''
    expect(await screen.findByRole('button', { name: `Rename ${backend.records[0].title}` })).toBeInTheDocument()
    expect(backend.fetch).toHaveBeenCalledWith(
      `/api/v1/resumes/${id}`,
      expect.objectContaining({ method: 'GET' }),
    )
  })

  it('autosaves an editor change with PATCH and shows it on the dashboard', async () => {
    const document = createBlankDocument('Autosave me')
    const backend = new FakeResumeBackend([makeRecord('resume-1', document)])
    vi.stubGlobal('fetch', backend.fetch)

    renderAt('/resume/resume-1')
    await screen.findByRole('button', { name: /Rename Autosave me/ })
    await userEvent.click(screen.getByRole('button', { name: 'modern' }))

    await waitFor(() => expect(useDocumentStore.getState().saveStatus).toBe('saved'), {
      timeout: 3000,
    })
    expect((backend.records[0].content as { template: { id: string } }).template.id).toBe('modern')

    expect(backend.fetch).toHaveBeenCalledWith(
      '/api/v1/resumes/resume-1',
      expect.objectContaining({ method: 'PATCH' }),
    )
  })

  it('deletes through the API and offers no restore action', async () => {
    const document = createBlankDocument('Delete me')
    const backend = new FakeResumeBackend([makeRecord('resume-1', document)])
    vi.stubGlobal('fetch', backend.fetch)

    renderAt('/')
    await screen.findByRole('link', { name: 'Open Delete me' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Delete me' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))

    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()
    expect(backend.records).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('shows a retryable error when the backend list request fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ detail: 'Server error' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    renderAt('/')

    expect(await screen.findByText('Could not load your resumes')).toBeInTheDocument()
    expect(screen.getByText('Server error')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })
})
