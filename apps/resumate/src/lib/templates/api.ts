// Database-backed template registry contract. The frontend maps the stable
// slug to a React component; names/descriptions/previews come from the API so
// the list is never hardcoded in UI code.
import { apiRequest } from '../apiClient'

export type ResumeTemplateRecord = {
  id: string
  name: string
  slug: string
  description: string
  category: string
  preview: Record<string, unknown>
  config: Record<string, unknown>
  is_active: boolean
  created_at: string
  updated_at: string
}

export const templatesApi = {
  list(): Promise<ResumeTemplateRecord[]> {
    return apiRequest<ResumeTemplateRecord[]>('/templates/')
  },
}
