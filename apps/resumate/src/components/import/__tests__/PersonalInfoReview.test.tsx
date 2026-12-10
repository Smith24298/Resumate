import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PersonalInfoReview } from '../PersonalInfoReview'
import type { ReviewEntry, ReviewField } from '../../../types/resumeImport'

function makeField(
  key: string,
  label: string,
  value: ReviewField['value'],
  value_type: ReviewField['value_type'] = 'string',
  selected = true,
): ReviewField {
  return {
    id: `field_${key}`,
    key,
    label,
    value,
    value_type,
    selected,
    editable: true,
    confidence: null,
    warning: null,
    original_value: value,
    source_path: `data.person.${key}`,
  }
}

function makeEntry(fields: ReviewField[]): ReviewEntry {
  return {
    id: 'entry-1',
    selected: true,
    label: 'Profile',
    fields,
    warnings: [],
    confidence: null,
    source_path: 'data.person',
    source_data: {},
  }
}

function renderPersonalInfo(fields: ReviewField[], disabled = false) {
  const onFieldChange = vi.fn()
  const onFieldSelect = vi.fn()
  return {
    ...render(
      <PersonalInfoReview
        entry={makeEntry(fields)}
        disabled={disabled}
        onFieldChange={onFieldChange}
        onFieldSelect={onFieldSelect}
      />,
    ),
    onFieldChange,
    onFieldSelect,
  }
}

describe('PersonalInfoReview', () => {
  it('renders full name prominently', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('profession', 'Profession / headline', 'Software Engineer'),
    ]
    renderPersonalInfo(fields)

    expect(screen.getByText('Jane Doe', { selector: 'h2' })).toBeInTheDocument()
    expect(screen.getByText('Software Engineer')).toBeInTheDocument()
  })

  it('renders contact info in compact cards', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('email', 'Email', 'jane@example.com'),
      makeField('phone', 'Phone', '+1-555-5555'),
      makeField('location_formatted', 'Location', 'New York, NY'),
      makeField('website', 'Website / link', 'https://example.com'),
    ]
    renderPersonalInfo(fields)

    expect(screen.getByText('jane@example.com')).toBeInTheDocument()
    expect(screen.getByText('+1-555-5555')).toBeInTheDocument()
    expect(screen.getByText('New York, NY')).toBeInTheDocument()
    expect(screen.getByText('https://example.com')).toBeInTheDocument()
  })

  it('groups location fields and puts raw variants under details', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('location_formatted', 'Location', 'New York, NY'),
      makeField('location_city', 'City', 'New York'),
      makeField('location_state', 'State', 'NY'),
      makeField('location_country', 'Country', 'USA'),
    ]
    renderPersonalInfo(fields)

    // Primary location shown prominently
    expect(screen.getByText('New York, NY')).toBeInTheDocument()

    // Raw location fields should be under "More extracted details" or "Location details"
    // They exist in the DOM but not as primary cards
    const details = screen.getByText(/Location details|More extracted details/)
    expect(details).toBeInTheDocument()
  })

  it('renders first name, last name as other contact details', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('first_name', 'First name', 'Jane'),
      makeField('last_name', 'Last name', 'Doe'),
    ]
    renderPersonalInfo(fields)

    expect(screen.getByText('First name')).toBeInTheDocument()
    expect(screen.getByText('Last name')).toBeInTheDocument()
  })

  it('hides technical metadata from primary view', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('occupation', 'Occupation', { classification: 'Engineer' }, 'object'),
    ]
    renderPersonalInfo(fields)

    // Occupation should not appear as a primary contact field label
    const labels = screen.getAllByText('Occupation')
    // All "Occupation" labels should be inside the details disclosure (not primary)
    labels.forEach((label) => {
      expect(label.closest('details')).not.toBeNull()
    })
  })

  it('supports field editing for other contact details', () => {
    const fields = [
      makeField('full_name', 'Full name', 'Jane Doe'),
      makeField('first_name', 'First name', 'Jane'),
    ]
    const { onFieldChange } = renderPersonalInfo(fields)

    // first_name is the second textbox (after full_name)
    const textboxes = screen.getAllByRole('textbox')
    fireEvent.change(textboxes[1], { target: { value: 'John' } })
    expect(onFieldChange).toHaveBeenCalledWith(
      'field_first_name',
      'John',
    )
  })
})
