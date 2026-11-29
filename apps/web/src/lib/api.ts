const API_BASE_URL = '/api/v1'

export interface FieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  public readonly status: number
  public readonly fieldErrors: FieldError[]

  constructor(message: string, status: number, fieldErrors: FieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type ApiOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
}

type UnauthorizedHandler = () => Promise<boolean>

let unauthorizedHandler: UnauthorizedHandler | null = null

/** AuthContext registers a single refresh attempt for expired access cookies. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

const AUTH_ENDPOINTS = new Set([
  '/auth/register',
  '/auth/login',
  '/auth/refresh-token',
  '/auth/logout',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function defaultMessage(status: number): string {
  switch (status) {
    case 0:
      return 'Unable to reach the server. Check your connection and try again.'
    case 400:
      return 'The request could not be completed.'
    case 401:
      return 'Your session has expired. Please sign in again.'
    case 403:
      return 'This action is not allowed.'
    case 404:
      return 'The requested item could not be found.'
    case 409:
      return 'This record already exists.'
    case 422:
      return 'Please check the highlighted fields.'
    default:
      return status >= 500
        ? 'The server had a problem. Please try again shortly.'
        : 'Something went wrong. Please try again.'
  }
}

function readErrors(
  status: number,
  payload: unknown,
): { message: string; fieldErrors: FieldError[] } {
  if (!isRecord(payload)) {
    return { message: defaultMessage(status), fieldErrors: [] }
  }

  const detail = payload.detail
  if (typeof detail === 'string') {
    return { message: detail, fieldErrors: [] }
  }

  if (Array.isArray(detail)) {
    const fieldErrors: FieldError[] = detail.flatMap((item) => {
      if (!isRecord(item)) return []
      const location = Array.isArray(item.loc) ? item.loc : []
      const field =
        location.length > 1 ? String(location[location.length - 1]) : 'form'
      const message =
        typeof item.msg === 'string' ? item.msg : 'Invalid value'
      return [{ field, message }]
    })

    return {
      message: fieldErrors[0]?.message ?? defaultMessage(status),
      fieldErrors,
    }
  }

  return { message: defaultMessage(status), fieldErrors: [] }
}

interface RawResponse {
  response: Response
  payload: unknown
}

async function send(
  endpoint: string,
  options: ApiOptions,
): Promise<RawResponse> {
  const { body, headers, ...rest } = options
  const hasBody = body !== undefined

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...rest,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(hasBody ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiError(defaultMessage(0), 0)
  }

  const payload = await response.json().catch(() => null)
  return { response, payload }
}

function unwrap<T>({ response, payload }: RawResponse): T {
  if (!response.ok) {
    const { message, fieldErrors } = readErrors(response.status, payload)
    throw new ApiError(message, response.status, fieldErrors)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return payload as T
}

async function withSessionRetry<T>(
  endpoint: string,
  request: () => Promise<T>,
): Promise<T> {
  try {
    return await request()
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      !unauthorizedHandler ||
      AUTH_ENDPOINTS.has(endpoint)
    ) {
      throw error
    }

    const refreshed = await unauthorizedHandler()
    if (!refreshed) throw error
    return request()
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  return withSessionRetry(endpoint, async () =>
    unwrap<T>(await send(endpoint, options)),
  )
}

export async function apiBlobRequest(endpoint: string): Promise<Blob> {
  return withSessionRetry(endpoint, async () => {
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      })
    } catch {
      throw new ApiError(defaultMessage(0), 0)
    }

    if (!response.ok) {
      const payload = await response.json().catch(() => null)
      const { message, fieldErrors } = readErrors(response.status, payload)
      throw new ApiError(message, response.status, fieldErrors)
    }

    return response.blob()
  })
}
