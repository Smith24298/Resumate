import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createBlankDocument } from '../../../data/seed'
import type { HeaderData } from '../../../model/schema'
import { PreviewPanel } from '../PreviewPanel'

function makeDocument(overrides: Partial<HeaderData> = {}) {
  const document = createBlankDocument('Test Resume')
  const header = document.sections[0]
  if (header && header.shape === 'header') {
    header.data = { ...header.data, fullName: 'Ada Lovelace', email: 'ada@example.com', ...overrides }
  }
  return document
}

describe('PreviewPanel validation errors', () => {
  it('does not show a validation error banner for a valid document', () => {
    render(<PreviewPanel document={makeDocument()} />)
    expect(screen.queryByText(/Cannot export/)).not.toBeInTheDocument()
  })

  it('shows the validation error banner and lists field errors for an invalid document', () => {
    const document = makeDocument({ fullName: '', email: 'not-an-email' })
    render(<PreviewPanel document={document} />)
    expect(screen.getByText(/Cannot export/)).toBeInTheDocument()
    expect(screen.getByText(/Full name is required/)).toBeInTheDocument()
    expect(screen.getByText(/Enter a valid email address/)).toBeInTheDocument()
  })
})
