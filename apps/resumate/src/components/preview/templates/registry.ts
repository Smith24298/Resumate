import { createElement, type ReactNode } from 'react'
import type { TemplateProps } from '../types'
import { Classic } from './Classic'
import { Modern } from './Modern'
import { MinimalAts } from './MinimalAts'
import { Technical } from './Technical'

/**
 * Stable slug -> component map. Metadata (names, descriptions, previews) comes
 * from the backend template registry; only the rendering implementation lives
 * in the frontend, so the database never stores executable code.
 */
export const TEMPLATE_COMPONENTS: Record<string, React.FC<TemplateProps>> = {
  'minimal-ats': MinimalAts,
  professional: Classic,
  technical: Technical,
  // Legacy document template ids remain supported for existing resumes.
  classic: Classic,
  modern: Modern,
}

export const DEFAULT_TEMPLATE_SLUG = 'professional'

/** Legacy ids map onto the closest registry template for selection state. */
export const LEGACY_TEMPLATE_ALIASES: Record<string, string> = {
  classic: 'professional',
  modern: 'technical',
}

export function resolveTemplateComponent(
  templateId: string | undefined,
): React.FC<TemplateProps> {
  const key = (templateId || DEFAULT_TEMPLATE_SLUG).toLowerCase()
  return TEMPLATE_COMPONENTS[key] ?? TEMPLATE_COMPONENTS[DEFAULT_TEMPLATE_SLUG]
}

export function templateSelectionSlug(templateId: string | undefined): string {
  const key = (templateId || DEFAULT_TEMPLATE_SLUG).toLowerCase()
  return LEGACY_TEMPLATE_ALIASES[key] ?? key
}

/**
 * Render a resume with its selected template. Keeping this as a plain function
 * (rather than assigning a component inside render) lets React treat each
 * template as a stable component type.
 */
export function renderTemplate(
  templateId: string | undefined,
  props: TemplateProps,
): ReactNode {
  const key = (templateId || DEFAULT_TEMPLATE_SLUG).toLowerCase()

  switch (key) {
    case 'minimal-ats':
      return createElement(MinimalAts, props)
    case 'technical':
      return createElement(Technical, props)
    case 'modern':
      return createElement(Modern, props)
    case 'professional':
    case 'classic':
    default:
      return createElement(Classic, props)
  }
}
