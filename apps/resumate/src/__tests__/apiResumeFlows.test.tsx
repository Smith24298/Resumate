import { beforeEach, describe, expect, it } from 'vitest'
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
import {
  mockHttp,
  type MockHttpRequest,
  type MockHttpResponse,
} from '../test/httpMock'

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

  constructor(records: ResumeRecord[] = []) {
    this.records = records
  }

  respond(request: MockHttpRequest): MockHttpResponse {
    const body = request.data
      ? (JSON.parse(String(request.data)) as Record<string, unknown>)
      : {}

    if (request.url === '/api/v1/templates/' && request.method === 'GET') {
      return {
        data: [
          {
            id: 'template-1',
            name: 'Minimal ATS',
            slug: 'minimal-ats',
            description: 'Parser-friendly single column.',
            category: 'ATS',
            preview: {},
            config: {},
            is_active: true,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
          {
            id: 'template-2',
            name: 'Professional',
            slug: 'professional',
            description: 'Balanced professional layout.',
            category: 'Professional',
            preview: {},
            config: {},
            is_active: true,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
          {
            id: 'template-3',
            name: 'Technical',
            slug: 'technical',
            description: 'Structured technical layout.',
            category: 'Technical',
            preview: {},
            config: {},
            is_active: true,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
          },
        ],
      }
    }

    if (request.url === '/api/v1/resumes/' && request.method === 'GET') {
      return { data: this.records }
    }
    if (request.url === '/api/v1/resumes/' && request.method === 'POST') {
      const created = makeRecord(
        `resume-${this.records.length + 1}`,
        body.content as unknown as ResumeDocument,
        { title: String(body.title), updated_at: '2026-01-03T00:00:00Z' },
      )
      this.records.unshift(created)
      return { status: 201, data: created }
    }

    const id = decodeURIComponent(request.url.split('/').pop() ?? '')
    const index = this.records.findIndex((item) => item.id === id)
    if (index === -1) return { status: 404, data: { detail: 'Resume not found.' } }

    if (request.method === 'GET') return { data: this.records[index] }
    if (request.method === 'PATCH') {
      this.records[index] = {
        ...this.records[index],
        ...(body.title === undefined ? {} : { title: String(body.title) }),
        ...(body.content === undefined
          ? {}
          : { content: body.content as Record<string, unknown> }),
        updated_at: '2026-01-04T00:00:00Z',
      }
      return { data: this.records[index] }
    }
    if (request.method === 'DELETE') {
      this.records.splice(index, 1)
      return { status: 204 }
    }

    return { status: 405, data: { detail: 'Method not allowed' } }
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

describe('resume flows through the API repository', () => {
  it('creates a backend resume and opens it in the editor', async () => {
    const backend = new FakeResumeBackend()
    const http = mockHttp((request) => backend.respond(request))

    const { router } = renderAt('/')
    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Start with sample/ }))

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/resume\//))
    expect(backend.records).toHaveLength(1)
    const id = router.state.location.pathname.split('/').pop() ?? ''
    expect(await screen.findByRole('button', { name: `Rename ${backend.records[0].title}` })).toBeInTheDocument()
    expect(http.requests).toContainEqual(
      expect.objectContaining({
        url: `/api/v1/resumes/${id}`,
        method: 'GET',
      }),
    )
  })

  it('autosaves an editor change with PATCH and shows it on the dashboard', async () => {
    const document = createBlankDocument('Autosave me')
    const backend = new FakeResumeBackend([makeRecord('resume-1', document)])
    const http = mockHttp((request) => backend.respond(request))

    renderAt('/resume/resume-1')
    await screen.findByRole('button', { name: /Rename Autosave me/ })
    await userEvent.click(await screen.findByRole('button', { name: 'Technical' }))

    await waitFor(() => expect(useDocumentStore.getState().saveStatus).toBe('saved'), {
      timeout: 3000,
    })
    expect((backend.records[0].content as { template: { id: string } }).template.id).toBe('technical')

    expect(http.requests).toContainEqual(
      expect.objectContaining({
        url: '/api/v1/resumes/resume-1',
        method: 'PATCH',
      }),
    )
  })

  it('deletes through the API and offers no restore action', async () => {
    const document = createBlankDocument('Delete me')
    const backend = new FakeResumeBackend([makeRecord('resume-1', document)])
    mockHttp((request) => backend.respond(request))

    renderAt('/')
    await screen.findByRole('link', { name: 'Open Delete me' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Delete me' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))

    expect(await screen.findByText('No resumes yet')).toBeInTheDocument()
    expect(backend.records).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('shows a retryable error when the backend list request fails', async () => {
    mockHttp({ status: 500, data: { detail: 'Server error' } })

    renderAt('/')

    expect(await screen.findByText('Could not load your resumes')).toBeInTheDocument()
    expect(screen.getByText('Server error')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })
})
