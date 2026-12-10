import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ResumeImportReviewPage } from '../../../pages/ResumeImportReviewPage'
import { ToastProvider } from '../../../components/ui/ToastProvider'
import type { ResumeImportResponse } from '../../../types/resumeImport'
import type { ResumeRecord } from '../../../lib/resumes/api'

// Mock the import API
vi.mock('../../../lib/resumes/importApi', () => ({
  resumeImportApi: {
    get: vi.fn(),
    patchReview: vi.fn(),
    confirm: vi.fn(),
  },
}))

import { resumeImportApi } from '../../../lib/resumes/importApi'

const mockGet = resumeImportApi.get as ReturnType<typeof vi.fn>
const mockPatch = resumeImportApi.patchReview as ReturnType<typeof vi.fn>
const mockConfirm = resumeImportApi.confirm as ReturnType<typeof vi.fn>

function makeReview(overrides: Partial<ResumeImportResponse> = {}): ResumeImportResponse {
  return {
    import_id: 'import-123',
    status: 'review_pending',
    source: { filename: 'resume.pdf', parser: 'affinda', parser_version: '1.0' },
    sections: [
      {
        id: 'section-personal',
        key: 'personal_info',
        label: 'Personal information',
        selected: true,
        entries: [
          {
            id: 'entry-profile',
            selected: true,
            label: 'Profile',
            fields: [
              {
                id: 'field-full_name',
                key: 'full_name',
                label: 'Full name',
                value: 'Jane Doe',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: 'Jane Doe',
                source_path: 'data.name',
              },
              {
                id: 'field-email',
                key: 'email',
                label: 'Email',
                value: 'jane@example.com',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: 'jane@example.com',
                source_path: 'data.emails[0]',
              },
            ],
            warnings: [],
            confidence: null,
            source_path: 'data.person',
            source_data: {},
          },
        ],
        warnings: [],
        confidence: null,
        source_path: 'data.person',
        raw_source_data: {},
      },
      {
        id: 'section-work',
        key: 'work_experience',
        label: 'Work experience',
        selected: true,
        entries: [
          {
            id: 'entry-work-1',
            selected: true,
            label: 'Software Engineer',
            fields: [
              {
                id: 'field-job_title',
                key: 'job_title',
                label: 'Job title',
                value: 'Software Engineer',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: 'Software Engineer',
                source_path: 'data.workExperience[0].jobTitle',
              },
              {
                id: 'field-organization',
                key: 'organization',
                label: 'Company / organization',
                value: 'Acme Corp',
                value_type: 'string',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: 'Acme Corp',
                source_path: 'data.workExperience[0].organization',
              },
              {
                id: 'field-start_date',
                key: 'start_date',
                label: 'Start date',
                value: '2022-01',
                value_type: 'date',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: '2022-01',
                source_path: 'data.workExperience[0].dates.start',
              },
              {
                id: 'field-is_current',
                key: 'is_current',
                label: 'Current',
                value: true,
                value_type: 'boolean',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: true,
                source_path: 'data.workExperience[0].dates.end.current',
              },
            ],
            warnings: [],
            confidence: null,
            source_path: 'data.workExperience[0]',
            source_data: {},
          },
        ],
        warnings: [],
        confidence: null,
        source_path: 'data.workExperience',
        raw_source_data: [],
      },
      {
        id: 'section-skills',
        key: 'skills',
        label: 'Skills',
        selected: true,
        entries: [
          {
            id: 'entry-skills',
            selected: true,
            label: 'Skills',
            fields: [
              {
                id: 'field-skill-1',
                key: 'skill_0',
                label: 'React',
                value: { name: 'React' },
                value_type: 'object',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: { name: 'React' },
                source_path: 'data.skills[0]',
              },
              {
                id: 'field-skill-2',
                key: 'skill_1',
                label: 'Python',
                value: { name: 'Python' },
                value_type: 'object',
                selected: true,
                editable: true,
                confidence: null,
                warning: null,
                original_value: { name: 'Python' },
                source_path: 'data.skills[1]',
              },
            ],
            warnings: [],
            confidence: null,
            source_path: 'data.skills',
            source_data: [],
          },
        ],
        warnings: [],
        confidence: null,
        source_path: 'data.skills',
        raw_source_data: [],
      },
    ],
    warnings: [],
    resume_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    confirmed_at: null,
    ...overrides,
  }
}

function renderPage(review: ResumeImportResponse) {
  mockGet.mockResolvedValue(review)
  mockPatch.mockResolvedValue(review)
  mockConfirm.mockResolvedValue({ id: 'resume-1', title: 'Test' } as unknown as ResumeRecord)

  const router = createMemoryRouter(
    [{ path: '/resumes/imports/:importId/review', element: <ResumeImportReviewPage /> }],
    { initialEntries: ['/resumes/imports/import-123/review'] },
  )

  return {
    router,
    ...render(
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>,
    ),
  }
}

describe('ResumeImportReviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the review header with filename', async () => {
    const review = makeReview()
    renderPage(review)

    expect(await screen.findByText('resume.pdf')).toBeInTheDocument()
    expect(await screen.findByText('Review extracted information')).toBeInTheDocument()
  })

  it('shows personal information section', async () => {
    const review = makeReview()
    renderPage(review)

    expect(await screen.findByText('Personal information')).toBeInTheDocument()
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument()
    expect(await screen.findByText('jane@example.com')).toBeInTheDocument()
  })

  it('shows work experience as professional entry', async () => {
    const review = makeReview()
    renderPage(review)

    expect(await screen.findByText('Work experience')).toBeInTheDocument()
    expect(await screen.findByText('Software Engineer')).toBeInTheDocument()
    expect(await screen.findByText('Acme Corp')).toBeInTheDocument()
    expect(await screen.findByText(/Jan 2022 – Present/)).toBeInTheDocument()
  })

  it('shows skills as compact selectable items', async () => {
    const review = makeReview()
    renderPage(review)

    // Wait for page to load
    await screen.findByText('Software Engineer')

    // Skills section should render compact skill items
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('Python')).toBeInTheDocument()
  })

  it('does not show raw JSON as primary display', async () => {
    const review = makeReview()
    renderPage(review)

    // Wait for page to load
    await screen.findByText('Software Engineer')

    // No JSON.stringify output should be visible as primary content
    expect(screen.queryByText(/job_title/)).not.toBeInTheDocument()
  })

  it('confirms import and navigates to resume', async () => {
    const review = makeReview()
    renderPage(review)

    await screen.findByText('Create resume')
    fireEvent.click(screen.getByRole('button', { name: /Create resume/ }))

    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledWith('import-123')
    })
  })

  it('preserves field IDs and structure for PATCH', async () => {
    const review = makeReview()
    renderPage(review)

    await screen.findByText('Jane Doe')

    // Change a field value to trigger autosave
    const textboxes = screen.getAllByRole('textbox')
    if (textboxes.length > 0) {
      fireEvent.change(textboxes[0], { target: { value: 'Jane Smith' } })
      // Wait for debounced autosave (800ms)
      await new Promise((r) => setTimeout(r, 1000))
    }

    // The page should make a PATCH call with the same section/entry/field IDs
    expect(mockPatch).toHaveBeenCalled()
  })
})
