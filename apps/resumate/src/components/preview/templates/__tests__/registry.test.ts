import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TEMPLATE_SLUG,
  LEGACY_TEMPLATE_ALIASES,
  TEMPLATE_COMPONENTS,
  renderTemplate,
  templateSelectionSlug,
} from '../registry'
import { Classic } from '../Classic'
import { MinimalAts } from '../MinimalAts'
import { Technical } from '../Technical'

const document = {
  schemaVersion: 1,
  meta: { title: 'Registry test' },
  template: { id: 'professional', options: {} },
  sections: [],
} as never

describe('template registry', () => {
  it('maps every database slug to a rendering component', () => {
    expect(TEMPLATE_COMPONENTS['minimal-ats']).toBe(MinimalAts)
    expect(TEMPLATE_COMPONENTS.professional).toBe(Classic)
    expect(TEMPLATE_COMPONENTS.technical).toBe(Technical)
    expect(DEFAULT_TEMPLATE_SLUG).toBe('professional')
  })

  it('keeps legacy document ids renderable and aliases them for selection', () => {
    expect(TEMPLATE_COMPONENTS.classic).toBe(Classic)
    expect(TEMPLATE_COMPONENTS.modern).toBeDefined()
    expect(templateSelectionSlug('classic')).toBe('professional')
    expect(templateSelectionSlug('modern')).toBe('technical')
    expect(LEGACY_TEMPLATE_ALIASES).toMatchObject({
      classic: 'professional',
      modern: 'technical',
    })
  })

  it('falls back to the default template for unknown ids', () => {
    expect(templateSelectionSlug('does-not-exist')).toBe('does-not-exist')
    const element = renderTemplate('does-not-exist', {
      document,
      options: { fontSize: 10, margin: 'normal', accent: '#176F62' },
    })
    expect(element).toBeTruthy()
  })
})
