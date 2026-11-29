import { apiBlobRequest, apiRequest } from './api'

export interface ExperienceEntry {
  company: string
  role: string
  start_date: string
  end_date: string
  description: string
}

export interface EducationEntry {
  school: string
  degree: string
  field_of_study: string
  graduation_year: string
}

export interface ResumeContent {
  summary: string
  skills: string[]
  experience: ExperienceEntry[]
  education: EducationEntry[]
}

export interface Resume {
  id: string
  title: string
  content: ResumeContent
  created_at: string
  updated_at: string
}

export interface ResumeCreateInput {
  title: string
  content?: ResumeContent
}

export interface ResumeUpdateInput {
  title?: string
  content?: ResumeContent
}

export const emptyResumeContent: ResumeContent = {
  summary: '',
  skills: [],
  experience: [],
  education: [],
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string')
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  }
  return []
}

function asEntries(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
  }
  if (typeof value === 'object' && value !== null) {
    return [value as Record<string, unknown>]
  }
  return []
}

export function normalizeResumeContent(value: unknown): ResumeContent {
  const content = asRecord(value)
  return {
    summary: asString(content.summary),
    skills: asStringList(content.skills),
    experience: asEntries(content.experience).map((entry) => ({
      company: asString(entry.company),
      role: asString(entry.role),
      start_date: asString(entry.start_date),
      end_date: asString(entry.end_date),
      description: asString(entry.description),
    })),
    education: asEntries(content.education).map((entry) => ({
      school: asString(entry.school),
      degree: asString(entry.degree),
      field_of_study: asString(entry.field_of_study),
      graduation_year: asString(entry.graduation_year),
    })),
  }
}

function normalizeResume(value: Resume): Resume {
  return { ...value, content: normalizeResumeContent(value.content) }
}

export async function listResumes(): Promise<Resume[]> {
  const resumes = await apiRequest<Resume[]>('/resumes')
  return resumes.map(normalizeResume)
}

export async function getResume(id: string): Promise<Resume> {
  const resume = await apiRequest<Resume>(
    `/resumes/${encodeURIComponent(id)}`,
  )
  return normalizeResume(resume)
}

export async function createResume(data: ResumeCreateInput): Promise<Resume> {
  const resume = await apiRequest<Resume>('/resumes', {
    method: 'POST',
    body: data,
  })
  return normalizeResume(resume)
}

export async function updateResume(
  id: string,
  data: ResumeUpdateInput,
): Promise<Resume> {
  const resume = await apiRequest<Resume>(`/resumes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: data,
  })
  return normalizeResume(resume)
}

export async function deleteResume(id: string): Promise<void> {
  await apiRequest<void>(`/resumes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function downloadResumePdf(id: string, title: string): Promise<void> {
  const blob = await apiBlobRequest(`/resumes/${encodeURIComponent(id)}/pdf`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  link.href = url
  link.download = safeTitle ? `${safeTitle}.pdf` : 'resume.pdf'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
