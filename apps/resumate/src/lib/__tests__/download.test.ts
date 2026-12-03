import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { downloadBlob, safeFileName } from '../download'

describe('download helpers', () => {
  const createObjectURL = vi.fn(() => 'blob:test')
  const revokeObjectURL = vi.fn()
  const click = vi.fn()
  const remove = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node)
    vi.spyOn(document, 'createElement').mockReturnValue({
      click,
      remove,
      set href(_v: string) {},
      set download(_v: string) {},
    } as unknown as HTMLAnchorElement)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    createObjectURL.mockClear()
    revokeObjectURL.mockClear()
    click.mockClear()
    remove.mockClear()
  })

  it('safeFileName sanitizes and falls back', () => {
    expect(safeFileName('My Resume: 2026!')).toBe('my-resume-2026')
    expect(safeFileName('   ')).toBe('resume')
  })

  it('downloadBlob clicks anchor and revokes object URL', () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    downloadBlob(blob, 'file.pdf')
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(click).toHaveBeenCalled()
    expect(remove).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
  })
})
