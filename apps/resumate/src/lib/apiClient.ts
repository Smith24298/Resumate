export type ApiFieldErrors = Record<string, string>

type ValidationIssue = {
  loc?: unknown[]
  msg?: string
  type?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: ApiFieldErrors
  readonly detail: unknown

  constructor(
    message: string,
    status: number,
    detail: unknown,
    fieldErrors: ApiFieldErrors = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.fieldErrors = fieldErrors
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(
  /\/$/,
  '',
)

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

type ApiBlobRequestOptions = ApiRequestOptions & {
  accept?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseValidationDetail(detail: unknown): {
  message: string
  fieldErrors: ApiFieldErrors
} {
  const fieldErrors: ApiFieldErrors = {}
  let firstMessage: string | undefined

  if (Array.isArray(detail)) {
    for (const entry of detail) {
      if (!isRecord(entry)) continue

      const issue = entry as ValidationIssue
      const location = Array.isArray(issue.loc)
        ? issue.loc.filter((part) => typeof part === 'string' || typeof part === 'number')
        : []
      const field =
        location[0] === 'body' && location.length > 1 ? location[1] : location[0]

      if (typeof field === 'string' || typeof field === 'number') {
        const key = String(field)
        if (issue.msg && !fieldErrors[key]) fieldErrors[key] = issue.msg
      }

      if (!firstMessage && issue.msg) firstMessage = issue.msg
    }
  }

  return {
    message: firstMessage ?? 'Please correct the highlighted fields.',
    fieldErrors,
  }
}

function messageFromDetail(detail: unknown): string {
  if (typeof detail === 'string' && detail.trim()) return detail

  if (Array.isArray(detail)) {
    const messages = detail
      .map((entry) => (isRecord(entry) && typeof entry.msg === 'string' ? entry.msg : null))
      .filter((message): message is string => Boolean(message))

    if (messages.length > 0) return messages.join(' ')
  }

  return 'The server could not complete this request. Please try again.'
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null

  const text = await response.text()
  if (!text) return null

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const hasBody = options.body !== undefined

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (cause) {
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
      cause,
    )
  }

  const body = await readBody(response)

  if (!response.ok) {
    const detail = isRecord(body) ? body.detail : body

    if (response.status === 422) {
      const validation = parseValidationDetail(detail)
      throw new ApiError(validation.message, response.status, detail, validation.fieldErrors)
    }

    throw new ApiError(messageFromDetail(detail), response.status, detail)
  }

  return body as T
}

function filenameFromContentDisposition(value: string | null): string | null {
  if (!value) return null
  const utf8 = value.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].replace(/["']/g, ''))
    } catch {
      return utf8[1].replace(/["']/g, '')
    }
  }
  const plain = value.match(/filename="?([^";]+)"?/i)
  return plain?.[1] ?? null
}

export async function apiRequestBlob(
  path: string,
  options: ApiBlobRequestOptions = {},
): Promise<{ blob: Blob; filename: string | null; response: Response }> {
  const hasBody = options.body !== undefined
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        Accept: options.accept ?? 'application/octet-stream',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (cause) {
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
      cause,
    )
  }

  if (!response.ok) {
    const body = await readBody(response)
    const detail = isRecord(body) ? body.detail : body
    if (response.status === 422) {
      const validation = parseValidationDetail(detail)
      throw new ApiError(validation.message, response.status, detail, validation.fieldErrors)
    }
    throw new ApiError(messageFromDetail(detail), response.status, detail)
  }

  const blob = await response.blob()
  return {
    blob,
    filename: filenameFromContentDisposition(response.headers.get('Content-Disposition')),
    response,
  }
}
