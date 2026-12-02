import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HeaderForm } from '../HeaderForm'
import { sampleResumeDocument } from '../../../model/sample'
import type { HeaderSection } from '../../../model/schema'

function headerSection(): HeaderSection {
  const section = sampleResumeDocument.sections.find((item) => item.shape === 'header')
  if (!section) throw new Error('Sample document needs a header section')
  return {
    ...(section as HeaderSection),
    data: { ...section.data, links: [] },
  }
}

function HeaderHarness() {
  const [section, setSection] = useState(headerSection)
  return (
    <HeaderForm
      section={section}
      onChange={(data) => setSection((current) => ({ ...current, data }))}
    />
  )
}

describe('Form keyboard navigation', () => {
  it('moves focus forward and backward in visual order with Tab and Shift+Tab', async () => {
    const user = userEvent.setup()
    render(<HeaderHarness />)
    const fullName = screen.getByLabelText(/Full Name/)

    fullName.focus()
    expect(fullName).toHaveFocus()

    await user.tab()
    expect(screen.getByLabelText(/Headline/)).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText(/Email/)).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText(/Phone/)).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText(/Location/)).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Add Link' })).toHaveFocus()

    await user.tab({ shift: true })
    expect(screen.getByLabelText(/Location/)).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByLabelText(/Phone/)).toHaveFocus()
  })

  it('inserts normal spaces inside text inputs', async () => {
    const user = userEvent.setup()
    render(<HeaderHarness />)
    const fullName = screen.getByLabelText(/Full Name/)

    await user.clear(fullName)
    await user.type(fullName, 'Ada Lovelace')

    expect(fullName).toHaveValue('Ada Lovelace')
  })

  it('activates buttons with Enter and Space', async () => {
    const user = userEvent.setup()
    render(<HeaderHarness />)
    const addLink = screen.getByRole('button', { name: 'Add Link' })

    addLink.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Link label 1')).toBeVisible()

    addLink.focus()
    await user.keyboard(' ')
    expect(screen.getByLabelText('Link label 2')).toBeVisible()
  })

  it('keeps dynamically added fields in the Tab order and accepts spaces', async () => {
    const user = userEvent.setup()
    render(<HeaderHarness />)

    await user.click(screen.getByRole('button', { name: 'Add Link' }))
    const addLink = screen.getByRole('button', { name: 'Add Link' })
    const label = screen.getByLabelText('Link label 1')
    const url = screen.getByLabelText('Link URL 1')

    addLink.focus()
    await user.tab()
    expect(label).toHaveFocus()
    await user.tab()
    expect(url).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Remove link' })).toHaveFocus()

    await user.type(label, 'Personal Site')
    await user.type(url, 'https://example.com')

    expect(label).toHaveValue('Personal Site')
    expect(url).toHaveValue('https://example.com')
  })
})
