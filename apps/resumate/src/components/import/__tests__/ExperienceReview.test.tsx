import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExperienceReview } from '../ExperienceReview'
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
    source_path: `data.workExperience[0].${key}`,
  }
}

function makeEntry(fields: ReviewField[]): ReviewEntry {
  return {
    id: 'entry-1',
    selected: true,
    label: 'Software Engineer at Acme',
    fields,
    warnings: [],
    confidence: null,
    source_path: 'data.workExperience[0]',
    source_data: {},
  }
}

function renderExperience(fields: ReviewField[], disabled = false) {
  const onFieldChange = vi.fn()
  const onFieldSelect = vi.fn()
  return {
    ...render(
      <ExperienceReview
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

describe('ExperienceReview', () => {
  it('renders job title as primary heading', () => {
    const fields = [
      makeField('job_title', 'Job title', 'Software Engineer'),
      makeField('organization', 'Company / organization', 'Acme Corp'),
      makeField('location', 'Location', 'New York, NY'),
      makeField('start_date', 'Start date', '2022-01', 'date'),
      makeField('end_date', 'End date', null, 'date'),
      makeField('is_current', 'Current', true, 'boolean'),
      makeField('description', 'Description', 'Built scalable systems.'),
    ]
    renderExperience(fields)

    expect(screen.getByText('Software Engineer')).toBeInTheDocument()
    expect(screen.getByText('Acme Corp')).toBeInTheDocument()
    expect(screen.getByText('New York, NY')).toBeInTheDocument()
    expect(screen.getByText(/Jan 2022 – Present/)).toBeInTheDocument()
    expect(screen.getByText('Built scalable systems.')).toBeInTheDocument()
  })

  it('shows date range when both start and end exist', () => {
    const fields = [
      makeField('job_title', 'Job title', 'Engineer'),
      makeField('organization', 'Company / organization', 'Acme'),
      makeField('start_date', 'Start date', '2020-03', 'date'),
      makeField('end_date', 'End date', '2022-05', 'date'),
      makeField('is_current', 'Current', false, 'boolean'),
    ]
    renderExperience(fields)

    expect(screen.getByText(/Mar 2020 – May 2022/)).toBeInTheDocument()
  })

  it('shows edit button in default state', () => {
    const fields = [makeField('job_title', 'Job title', 'Engineer')]
    renderExperience(fields)

    expect(screen.getByRole('button', { name: /Edit/ })).toBeInTheDocument()
  })

  it('shows save button when editing', () => {
    const fields = [makeField('job_title', 'Job title', 'Engineer')]
    const { onFieldChange } = renderExperience(fields)

    fireEvent.click(screen.getByRole('button', { name: /Edit/ }))

    expect(screen.getByRole('button', { name: /Save/ })).toBeInTheDocument()

    // Change the title
    const input = screen.getAllByRole('textbox')[0]
    fireEvent.change(input, { target: { value: 'Senior Engineer' } })
    expect(onFieldChange).toHaveBeenCalledWith(
      'field_job_title',
      'Senior Engineer',
    )
  })

  it('disables controls when disabled', () => {
    const fields = [makeField('job_title', 'Job title', 'Engineer')]
    renderExperience(fields, true)

    expect(screen.getByRole('button', { name: /Edit/ })).toBeDisabled()
  })
})
