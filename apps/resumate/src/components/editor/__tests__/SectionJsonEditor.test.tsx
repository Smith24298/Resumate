import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SectionJsonEditor } from '../SectionJsonEditor'
import { sampleResumeDocument } from '../../../model/sample'
import type { Section } from '../../../model/schema'

function headerSection(): Section {
  const section = sampleResumeDocument.sections.find((item) => item.shape === 'header')
  if (!section) throw new Error('Sample document needs a header section')
  return section
}

function renderEditor() {
  const onApply = vi.fn<(section: Section) => { ok: true }>(() => ({ ok: true }))
  render(<SectionJsonEditor section={headerSection()} onApply={onApply} />)
  const textarea = screen.getByLabelText(
    'Personal Info section JSON',
  ) as HTMLTextAreaElement
  return { onApply, textarea }
}

function changeValue(textarea: HTMLTextAreaElement, value: string) {
  fireEvent.change(textarea, { target: { value } })
}

function selectAll(textarea: HTMLTextAreaElement) {
  textarea.setSelectionRange(0, textarea.value.length)
}

describe('SectionJsonEditor formatting', () => {
  it('formats valid JSON with the Format Document action without changing data', () => {
    const { textarea, onApply } = renderEditor()
    const section = headerSection()

    changeValue(textarea, JSON.stringify(section))
    fireEvent.click(screen.getByRole('button', { name: /Format Document/ }))

    expect(textarea.value).toBe(JSON.stringify(section, null, 2))
    expect(JSON.parse(textarea.value)).toEqual(section)
    expect(screen.getByText('Valid JSON · synced')).toBeVisible()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('supports the Shift+Alt+F and Ctrl+Shift+I format shortcuts', () => {
    const { textarea } = renderEditor()
    const section = headerSection()

    changeValue(textarea, JSON.stringify(section))
    fireEvent.keyDown(textarea, { key: 'F', shiftKey: true, altKey: true })
    expect(textarea.value).toBe(JSON.stringify(section, null, 2))

    changeValue(textarea, JSON.stringify(section))
    fireEvent.keyDown(textarea, { key: 'i', ctrlKey: true, shiftKey: true })
    expect(textarea.value).toBe(JSON.stringify(section, null, 2))
  })

  it('formats pasted JSON and keeps the pasted data', () => {
    const { textarea, onApply } = renderEditor()
    const section = headerSection()
    const pasted = JSON.stringify({
      ...section,
      data: { ...section.data, fullName: 'Pasted Name' },
    })

    selectAll(textarea)
    fireEvent.paste(textarea, {
      clipboardData: { getData: () => pasted },
    })

    expect(textarea.value).toBe(JSON.stringify(JSON.parse(pasted), null, 2))
    expect(onApply).toHaveBeenCalledTimes(1)
    const applied = onApply.mock.calls[0][0]
    expect(applied.data).toMatchObject({ fullName: 'Pasted Name' })
  })

  it('does not format invalid JSON and preserves the user input', () => {
    const { textarea, onApply } = renderEditor()
    const invalid = '{\n  "a": 1,\n  "b": \n}'

    changeValue(textarea, invalid)
    fireEvent.click(screen.getByRole('button', { name: /Format Document/ }))

    expect(textarea.value).toBe(invalid)
    expect(screen.getByText(/Cannot format JSON at line 4, column 1/)).toBeVisible()
    expect(screen.getByText('Invalid JSON syntax')).toBeVisible()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('shows syntax errors with a line and column', () => {
    const { textarea } = renderEditor()

    changeValue(textarea, '{\n  "a": 1\n  "b": 2\n}')

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('JSON syntax error')
    expect(alert).toHaveTextContent('Line 3, column 3')
  })
})

describe('SectionJsonEditor keyboard controls', () => {
  it('indents and outdents the current line with Tab and Shift+Tab', () => {
    const { textarea } = renderEditor()

    changeValue(textarea, '{\n"a": 1\n}')
    textarea.setSelectionRange(3, 3)
    fireEvent.keyDown(textarea, { key: 'Tab' })
    expect(textarea.value).toBe('{\n  "a": 1\n}')

    textarea.setSelectionRange(4, 4)
    fireEvent.keyDown(textarea, { key: 'Tab', shiftKey: true })
    expect(textarea.value).toBe('{\n"a": 1\n}')
  })

  it('indents and outdents a multi-line selection', () => {
    const { textarea } = renderEditor()
    const source = '{\n"a": 1,\n"b": [2]\n}'

    changeValue(textarea, source)
    selectAll(textarea)
    fireEvent.keyDown(textarea, { key: 'Tab' })
    expect(textarea.value).toBe('  {\n  "a": 1,\n  "b": [2]\n  }')

    selectAll(textarea)
    fireEvent.keyDown(textarea, { key: 'Tab', shiftKey: true })
    expect(textarea.value).toBe(source)
  })

  it('auto-indents a new line and keeps the caret inside empty braces', () => {
    const { textarea } = renderEditor()

    changeValue(textarea, '{}')
    textarea.setSelectionRange(1, 1)
    fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(textarea.value).toBe('{\n  \n}')
    expect(textarea.selectionStart).toBe(4)
  })

  it('pairs braces, brackets, and quotes and skips over closers', () => {
    const { textarea } = renderEditor()

    changeValue(textarea, '')
    textarea.setSelectionRange(0, 0)
    fireEvent.keyDown(textarea, { key: '{' })
    expect(textarea.value).toBe('{}')
    expect(textarea.selectionStart).toBe(1)

    fireEvent.keyDown(textarea, { key: '}' })
    expect(textarea.value).toBe('{}')
    expect(textarea.selectionStart).toBe(2)

    changeValue(textarea, '')
    textarea.setSelectionRange(0, 0)
    fireEvent.keyDown(textarea, { key: '"' })
    expect(textarea.value).toBe('""')
    expect(textarea.selectionStart).toBe(1)

    changeValue(textarea, '')
    textarea.setSelectionRange(0, 0)
    fireEvent.keyDown(textarea, { key: '[' })
    expect(textarea.value).toBe('[]')
  })

  it('undoes and redoes programmatic indentation edits', () => {
    const { textarea } = renderEditor()
    const initial = textarea.value

    changeValue(textarea, '{\n"a": 1\n}')
    textarea.setSelectionRange(3, 3)
    fireEvent.keyDown(textarea, { key: 'Tab' })
    expect(textarea.value).toBe('{\n  "a": 1\n}')

    fireEvent.keyDown(textarea, { key: 'z', ctrlKey: true })
    expect(textarea.value).toBe('{\n"a": 1\n}')

    fireEvent.keyDown(textarea, { key: 'z', ctrlKey: true, shiftKey: true })
    expect(textarea.value).toBe('{\n  "a": 1\n}')

    fireEvent.keyDown(textarea, { key: 'z', ctrlKey: true })
    fireEvent.keyDown(textarea, { key: 'z', ctrlKey: true })
    expect(textarea.value).toBe(initial)
  })

  it('allows Escape then Tab to leave the editor without indenting', () => {
    const { textarea } = renderEditor()
    const source = '{\n"a": 1\n}'

    changeValue(textarea, source)
    textarea.setSelectionRange(3, 3)
    fireEvent.keyDown(textarea, { key: 'Escape' })
    fireEvent.keyDown(textarea, { key: 'Tab' })

    expect(textarea.value).toBe(source)
  })

  it('does not intercept Ctrl+F so the browser find remains accessible', () => {
    const { textarea } = renderEditor()
    const source = '{\n"a": 1\n}'
    changeValue(textarea, source)

    // Ctrl+F must not be preventDefault-ed — simulate by checking the value is unchanged
    // and the key is not handled as an editor command.
    const event = { key: 'f', ctrlKey: true, shiftKey: false, altKey: false, preventDefault: vi.fn() }
    fireEvent.keyDown(textarea, event)

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(textarea.value).toBe(source)
  })

  it('does not intercept Ctrl+H', () => {
    const { textarea } = renderEditor()
    const source = '{\n"a": 1\n}'
    changeValue(textarea, source)

    const event = { key: 'h', ctrlKey: true, shiftKey: false, altKey: false, preventDefault: vi.fn() }
    fireEvent.keyDown(textarea, event)

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(textarea.value).toBe(source)
  })
})
