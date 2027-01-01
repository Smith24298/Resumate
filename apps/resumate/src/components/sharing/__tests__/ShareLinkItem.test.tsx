import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { ShareLinkSummary } from '../../../lib/resumes/api'
import { ShareLinkItem } from '../ShareLinkItem'

const baseShare: ShareLinkSummary = {
  id: 'share-1',
  resume_id: 'resume-1',
  role: 'reader',
  label: 'Test share',
  expires_at: null,
  revoked_at: null,
  last_accessed_at: null,
  access_count: 0,
  version_id: null,
  pinned_version_number: null,
  pinned: false,
  allow_download_pdf: false,
  comment_count: 0,
  pending_suggestions: 0,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('ShareLinkItem', () => {
  it('renders an active reader share link', () => {
    render(<ShareLinkItem share={baseShare} onRevoke={vi.fn()} onReview={vi.fn()} />)
    expect(screen.getByText('Test share')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('reader')).toBeInTheDocument()
  })

  it('renders a reviewer share link', () => {
    render(
      <ShareLinkItem
        share={{ ...baseShare, role: 'reviewer' }}
        onRevoke={vi.fn()}
        onReview={vi.fn()}
      />,
    )
    expect(screen.getByText('reviewer')).toBeInTheDocument()
  })

  it('renders a revoked share link', () => {
    render(
      <ShareLinkItem
        share={{ ...baseShare, revoked_at: '2026-01-02T00:00:00Z', is_active: false }}
        onRevoke={vi.fn()}
        onReview={vi.fn()}
      />,
    )
    expect(screen.getByText('Revoked')).toBeInTheDocument()
  })

  it('renders an expired share link', () => {
    render(
      <ShareLinkItem
        share={{
          ...baseShare,
          expires_at: '2020-01-01T00:00:00Z',
          is_active: true,
        }}
        onRevoke={vi.fn()}
        onReview={vi.fn()}
      />,
    )
    expect(screen.getByText('Expired')).toBeInTheDocument()
  })

  it('calls onRevoke when revoke button is clicked', () => {
    const onRevoke = vi.fn()
    render(
      <ShareLinkItem share={baseShare} onRevoke={onRevoke} onReview={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Revoke share link/ }))
    expect(onRevoke).toHaveBeenCalledTimes(1)
  })
})
