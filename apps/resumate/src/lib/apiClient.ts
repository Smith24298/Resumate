// Single Axios boundary for same-origin API calls.
//
// The instance owns cookie transport, JSON handling and error normalization.
// A response interceptor also owns the access-token policy: one shared refresh
// on 401, one retry, and the session-expired event when refresh fails. Auth
// routes opt out with `skipAuthRefresh` so bad credentials never trigger it.
import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios'
import type { AuthUser } from './auth/types'
import { announceSessionExpired } from './auth/sessionEvents'

export type ApiFieldErrors = Record<string, string>

type ValidationIssue = {
  loc?: unknown[]
  msg?: string
  type?: string
}

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  skipAuthRefresh?: boolean
  _retry?: boolean
}

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Skip the 401 refresh/retry interceptor for auth routes. */
    skipAuthRefresh?: boolean
  }

  interface InternalAxiosRequestConfig {
    /** Set after the first refresh attempt so a request can never loop. */
    _retry?: boolean
  }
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

// Exported so tests can install a mock Axios adapter while still exercising
// the real interceptors.
export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  skipAuthRefresh?: boolean
}

type ApiBlobRequestOptions = ApiRequestOptions & {
  accept?: string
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

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text()
  if (typeof blob.arrayBuffer === 'function') {
    return blob
      .arrayBuffer()
      .then((buffer) => new TextDecoder().decode(buffer))
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result ?? ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob)
    })
  }
  return Promise.resolve('')
}

/**
 * Axios parses JSON automatically, but Blob requests hand error bodies back as
 * a Blob. Decode it so PDF failures still surface FastAPI's `detail` message.
 */
async function readErrorBody(data: unknown): Promise<unknown> {
  if (typeof Blob === 'undefined' || !(data instanceof Blob)) return data

  const text = await readBlobText(data)
  if (!text) return null

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof ApiError) return error

  if (!axios.isAxiosError(error) || !error.response) {
    return new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
      error,
    )
  }

  const body = await readErrorBody(error.response.data)
  const detail = isRecord(body) ? body.detail : body

  if (error.response.status === 422) {
    const validation = parseValidationDetail(detail)
    return new ApiError(
      validation.message,
      error.response.status,
      detail,
      validation.fieldErrors,
    )
  }

  return new ApiError(
    messageFromDetail(detail),
    error.response.status,
    detail,
  )
}

let inFlightRefresh: Promise<AuthUser> | null = null

/** Share one refresh request across every caller that sees a 401. */
export function refreshSessionOnce(): Promise<AuthUser> {
  if (!inFlightRefresh) {
    inFlightRefresh = httpClient
      .post<AuthUser>('/auth/refresh-token', undefined, {
        skipAuthRefresh: true,
      })
      .then((response) => response.data)
      .finally(() => {
        inFlightRefresh = null
      })
  }

  return inFlightRefresh
}

function shouldRefreshSession(error: AxiosError): boolean {
  const config = error.config as RetryableRequestConfig | undefined

  return (
    error.response?.status === 401 &&
    config !== undefined &&
    !config.skipAuthRefresh &&
    !config._retry
  )
}

httpClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isCancel(error)) throw error

    if (axios.isAxiosError(error) && shouldRefreshSession(error)) {
      const config = error.config as RetryableRequestConfig
      config._retry = true

      try {
        await refreshSessionOnce()
      } catch {
        announceSessionExpired()
        throw await toApiError(error)
      }

      return httpClient.request(config)
    }

    throw await toApiError(error)
  },
)

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await httpClient.request<T>({
    url: path,
    method: options.method ?? 'GET',
    data: options.body,
    signal: options.signal,
    skipAuthRefresh: options.skipAuthRefresh,
  })

  // Preserve the old fetch-client contract for no-content responses.
  return (response.status === 204 ? null : response.data) as T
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
): Promise<{ blob: Blob; filename: string | null }> {
  const response = await httpClient.request<Blob>({
    url: path,
    method: options.method ?? 'GET',
    data: options.body,
    signal: options.signal,
    responseType: 'blob',
    skipAuthRefresh: options.skipAuthRefresh,
    headers: { Accept: options.accept ?? 'application/octet-stream' },
  })

  const disposition = response.headers['content-disposition']

  return {
    blob: response.data,
    filename: filenameFromContentDisposition(
      typeof disposition === 'string' ? disposition : null,
    ),
  }
}

export function isUnauthorized(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 401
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
