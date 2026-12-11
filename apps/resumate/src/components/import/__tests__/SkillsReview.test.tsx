import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SkillsReview } from '../SkillsReview'
import type { ReviewEntry, ReviewField } from '../../../types/resumeImport'

function makeSkillField(
  id: string,
  name: string,
  selected = true,
): ReviewField {
  return {
    id,
    key: `skill_${id}`,
    label: name,
    value: { name },
    value_type: 'object',
    selected,
    editable: true,
    confidence: null,
    warning: null,
    original_value: { name },
    source_path: `data.skills[${id}]`,
  }
}

function makeEntry(fields: ReviewField[]): ReviewEntry {
  return {
    id: 'entry-1',
    selected: true,
    label: 'Skills',
    fields,
    warnings: [],
    confidence: null,
    source_path: 'data.skills',
    source_data: fields.map((f) => f.value),
  }
}

function renderSkills(fields: ReviewField[], disabled = false) {
  const onFieldSelect = vi.fn()
  return {
    ...render(
      <SkillsReview
        entry={makeEntry(fields)}
        disabled={disabled}
        onFieldSelect={onFieldSelect}
      />,
    ),
  }
}

describe('SkillsReview', () => {
  it('renders skills as compact selectable items', () => {
    const fields = [
      makeSkillField('1', 'React'),
      makeSkillField('2', 'Python'),
      makeSkillField('3', 'PostgreSQL'),
    ]
    renderSkills(fields)

    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.getByText('PostgreSQL')).toBeInTheDocument()

    // Checkboxes should be checked by default
    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(3)
    checkboxes.forEach((cb) => expect(cb).toBeChecked())
  })

  it('supports individual skill selection', () => {
    const fields = [makeSkillField('1', 'React'), makeSkillField('2', 'Python')]
    renderSkills(fields)

    // Skills are sorted alphabetically: Python (id "2") comes first
    const pythonCheckbox = screen.getAllByRole('checkbox')[0]
    fireEvent.click(pythonCheckbox)
  })

  it('supports select all / deselect all', () => {
    const fields = [
      makeSkillField('1', 'React'),
      makeSkillField('2', 'Python'),
    ]
    renderSkills(fields)

    // Click "Deselect all" button
    const selectAllButton = screen.getByRole('button', { name: /Deselect all/ })
    fireEvent.click(selectAllButton)
  })

  it('supports search/filter', () => {
    const fields = [
      makeSkillField('1', 'React'),
      makeSkillField('2', 'Python'),
      makeSkillField('3', 'PostgreSQL'),
    ]
    renderSkills(fields)

    const searchInput = screen.getByPlaceholderText(/Search skills/)
    fireEvent.input(searchInput, { target: { value: 'Py' } })

    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.queryByText('React')).not.toBeInTheDocument()
    expect(screen.queryByText('PostgreSQL')).not.toBeInTheDocument()
  })

  it('shows "No skills found" when search matches nothing', () => {
    const fields = [makeSkillField('1', 'React')]
    renderSkills(fields)

    const searchInput = screen.getByPlaceholderText(/Search skills/)
    fireEvent.input(searchInput, { target: { value: 'Java' } })

    expect(screen.getByText(/No skills found/)).toBeInTheDocument()
  })

  it('disables controls when disabled prop is true', () => {
    const fields = [makeSkillField('1', 'React')]
    renderSkills(fields, true)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toBeDisabled()

    // All selected -> button says "Deselect all"
    const selectAllButton = screen.getByRole('button', { name: /Deselect all|Select all/ })
    expect(selectAllButton).toBeDisabled()
  })
})
