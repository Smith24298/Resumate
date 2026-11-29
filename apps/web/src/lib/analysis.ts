import { apiRequest } from './api'

export interface AnalysisResult {
  score: number
  keyword_coverage: number
  matched_keywords: string[]
  missing_keywords: string[]
  strengths: string[]
  suggestions: string[]
  summary: string
}

export function analyzeResume(
  resumeId: string,
  jobDescription: string,
): Promise<AnalysisResult> {
  return apiRequest<AnalysisResult>(
    `/analysis/resumes/${encodeURIComponent(resumeId)}`,
    {
      method: 'POST',
      body: { job_description: jobDescription },
    },
  )
}
