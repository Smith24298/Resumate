import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { VersionDetail as VersionDetailDto, VersionSummary } from '../../../lib/resumes/api'
import { mockHttp, type MockHttpRequest, type MockHttpResponse } from '../../../test/httpMock'
import { ToastProvider } from '../../ui/ToastProvider'
import { VersionTimeline } from '../VersionTimeline'
import { VersionDetail as VersionDetailComponent } from '../VersionDetail'
import { CreateVersionDialog } from '../CreateVersionDialog'
import { RestoreConfirmDialog } from '../RestoreConfirmDialog'

const resumeId = 'resume-1'
const versionId = 'version-1'
const expectedUpdatedAt = '2026-01-02T00:00:00Z'

const baseVersion: VersionSummary = {
  id: versionId,
  resume_id: resumeId,
  version_number: 1,
  source_type: 'manual',
  change_summary: 'Initial checkpoint',
  title: 'My Resume',
  content_hash: 'sha256:abc123',
  restored_from_version_id: null,
  created_at: '2026-01-01T00:00:00Z',
  is_current: true,
}

const versionDetail: VersionDetailDto = {
  ...baseVersion,
  content: {
    sections: [
      { title: 'Personal Info', shape: 'text' },
      { title: 'Work Experience', shape: 'list' },
    ],
  },
  restored_from_version_number: null,
  created: true,
}

const restoredResume = {
  id: resumeId,
  title: 'My Resume',
  content: versionDetail.content,
  user_id: 'user-1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-03T00:00:00Z',
}

describe('VersionTimeline', () => {
  it('renders an empty state ("No versions yet") when versions=[]', () => {
    render(
      <ToastProvider>
        <VersionTimeline versions={[]} isLoading={false} onSelect={vi.fn()} />
      </ToastProvider>
    )
    expect(screen.getByText('No versions yet.')).toBeInTheDocument()
    expect(screen.getByText(/Create a checkpoint to save a snapshot/)).toBeInTheDocument()
  })

  it('renders version rows and calls onSelect when a row is clicked', async () => {
    const onSelect = vi.fn()
    render(
      <ToastProvider>
        <VersionTimeline
          versions={[baseVersion]}
          isLoading={false}
          onSelect={onSelect}
        />
      </ToastProvider>
    )

    expect(screen.getByText('v1')).toBeInTheDocument()
    expect(screen.getByText('Manual')).toBeInTheDocument() // source type badge
    expect(screen.getByText('Initial checkpoint')).toBeInTheDocument()
    expect(screen.getByText('My Resume')).toBeInTheDocument()
    expect(screen.getByText('Current')).toBeInTheDocument()
    expect(screen.getByText('Live checkpoint')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Inspect version 1/ }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(baseVersion)
  })
})

describe('VersionDetail', () => {
  it('renders a read-only inspector for a version', () => {
    render(
      <ToastProvider>
        <VersionDetailComponent
          version={versionDetail}
          currentVersion={baseVersion}
          versions={[baseVersion]}
          onRestore={vi.fn()}
          onCompare={vi.fn()}
          onCompareLive={vi.fn()}
        />
      </ToastProvider>
    )

    expect(screen.getByText('v1')).toBeInTheDocument()
    expect(screen.getByText('Manual')).toBeInTheDocument() // source type
    expect(screen.getByText('My Resume')).toBeInTheDocument() // title
    expect(screen.getByText('Initial checkpoint')).toBeInTheDocument() // change summary
    expect(screen.getByText('2 sections')).toBeInTheDocument() // section count

    const pre = document.querySelector('pre')
    expect(pre).not.toBeNull()
    expect(pre!.textContent).toContain(JSON.stringify(versionDetail.content, null, 2))
  })

  it('renders "Select a version" when no version is selected', () => {
    render(
      <ToastProvider>
        <VersionDetailComponent
          version={null}
          currentVersion={null}
          versions={[]}
          onRestore={vi.fn()}
          onCompare={vi.fn()}
          onCompareLive={vi.fn()}
        />
      </ToastProvider>
    )
    expect(screen.getByText('Select a version')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Restore this version' }),
    ).not.toBeInTheDocument()
  })

  it('exposes read-only compare/restore controls but no mutate-live-doc controls', () => {
    render(
      <ToastProvider>
        <VersionDetailComponent
          version={versionDetail}
          currentVersion={baseVersion}
          versions={[baseVersion]}
          onRestore={vi.fn()}
          onCompare={vi.fn()}
          onCompareLive={vi.fn()}
        />
      </ToastProvider>
    )

    expect(screen.getByRole('button', { name: 'Restore this version' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compare with live resume' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compare' })).toBeInTheDocument()

    expect(screen.queryAllByRole('button', { name: /^Save$/i })).toHaveLength(0)
    expect(screen.queryAllByRole('button', { name: /^Update$/i })).toHaveLength(0)
    expect(screen.queryAllByRole('button', { name: /^Apply$/i })).toHaveLength(0)
    expect(screen.queryAllByRole('button', { name: /^Publish$/i })).toHaveLength(0)
  })
})

describe('CreateVersionDialog', () => {
  it('submits change_summary + deduplicate, disables while submitting, calls onCreated', async () => {
    const onCreated = vi.fn()
    let resolveCreate!: (response: MockHttpResponse) => void
    const createDeferred = new Promise<MockHttpResponse>((resolve) => {
      resolveCreate = resolve
    })

    const http = mockHttp((request: MockHttpRequest) => {
      if (
        request.url === `/api/v1/resumes/${resumeId}/versions` &&
        request.method === 'POST'
      ) {
        return createDeferred
      }
      return { status: 500, data: { detail: 'Unexpected request' } }
    })

    render(
      <ToastProvider>
        <CreateVersionDialog
          open
          onClose={vi.fn()}
          resumeId={resumeId}
          onCreated={onCreated}
        />
      </ToastProvider>
    )

    const summary = screen.getByLabelText('Change summary')
    await userEvent.type(summary, 'Added summary section')
    // deduplicate defaults to true; leave it checked.
    expect((summary as HTMLTextAreaElement).value).toBe('Added summary section')

    await userEvent.click(screen.getByRole('button', { name: 'Create checkpoint' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Creating/ })).toBeDisabled(),
    )
    expect(onCreated).not.toHaveBeenCalled()

    const createRequest = http.requests.find(
      (request) =>
        request.method === 'POST' &&
        request.url === `/api/v1/resumes/${resumeId}/versions`,
    )
    expect(createRequest).toBeDefined()
    const body = JSON.parse(String(createRequest!.data))
    expect(body.change_summary).toBe('Added summary section')
    expect(body.deduplicate).toBe(true)

    resolveCreate({ status: 200, data: versionDetail })
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(versionDetail))
    expect(screen.getByRole('button', { name: 'Create checkpoint' })).toBeEnabled()
  })
})

describe('RestoreConfirmDialog', () => {
  it('shows the restore explanation and calls restore with expected_updated_at', async () => {
    const onRestored = vi.fn()
    let resolveRestore!: (response: MockHttpResponse) => void
    const restoreDeferred = new Promise<MockHttpResponse>((resolve) => {
      resolveRestore = resolve
    })

    const http = mockHttp((request: MockHttpRequest) => {
      if (
        request.url ===
        `/api/v1/resumes/${resumeId}/versions/${versionId}/restore` &&
        request.method === 'POST'
      ) {
        return restoreDeferred
      }
      return { status: 500, data: { detail: 'Unexpected request' } }
    })

    render(
      <ToastProvider>
        <RestoreConfirmDialog
          open
          onClose={vi.fn()}
          resumeId={resumeId}
          versionId={versionId}
          versionNumber={1}
          expectedUpdatedAt={expectedUpdatedAt}
          onRestored={onRestored}
        />
      </ToastProvider>
    )

    // Restore explanation: new immutable version, historical snapshot never modified.
    expect(screen.getByText(/historical snapshot itself is never modified/)).toBeInTheDocument()
    expect(screen.getByText(/new immutable version/)).toBeInTheDocument()
    expect(screen.getByText(/Restoring version v1 will/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Restore version' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Restoring/ })).toBeDisabled(),
    )

    const restoreRequest = http.requests.find(
      (request) =>
        request.method === 'POST' &&
        request.url ===
          `/api/v1/resumes/${resumeId}/versions/${versionId}/restore`,
    )
    expect(restoreRequest).toBeDefined()
    const body = JSON.parse(String(restoreRequest!.data))
    expect(body.expected_updated_at).toBe(expectedUpdatedAt)

    resolveRestore({ status: 200, data: { resume: restoredResume, version: versionDetail } })
    await waitFor(() => expect(onRestored).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Restore version' })).toBeEnabled()
  })

  it('shows conflict UI with "Refresh timeline" on 409', async () => {
    const onRefresh = vi.fn()
    mockHttp({ status: 409, data: { detail: 'Resume changed since this version was taken.' } })

    render(
      <ToastProvider>
        <RestoreConfirmDialog
          open
          onClose={vi.fn()}
          resumeId={resumeId}
          versionId={versionId}
          versionNumber={1}
          expectedUpdatedAt={expectedUpdatedAt}
          onRestored={vi.fn()}
          onRefresh={onRefresh}
        />
      </ToastProvider>
    )

    await userEvent.click(screen.getByRole('button', { name: 'Restore version' }))
    await waitFor(() =>
      expect(screen.getByText(/Resume changed since this version/)).toBeInTheDocument(),
    )
    const dialog = screen.getByRole('dialog')
    await expect(within(dialog).getByRole('button', { name: 'Refresh timeline' })).toBeInTheDocument()
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('shows "This version no longer exists." on 404', async () => {
    mockHttp({ status: 404, data: { detail: 'Version not found.' } })

    render(
      <ToastProvider>
        <RestoreConfirmDialog
          open
          onClose={vi.fn()}
          resumeId={resumeId}
          versionId={versionId}
          versionNumber={1}
          expectedUpdatedAt={expectedUpdatedAt}
          onRestored={vi.fn()}
        />
      </ToastProvider>
    )

    await userEvent.click(screen.getByRole('button', { name: 'Restore version' }))
    const dialog = screen.getByRole('dialog')
    await waitFor(() =>
      expect(within(dialog).getByText('This version no longer exists.')).toBeInTheDocument(),
    )
  })
})
