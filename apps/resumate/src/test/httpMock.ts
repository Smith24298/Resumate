// Test-only Axios adapter. It keeps the real client interceptors in the path
// while replacing the network transport with deterministic responses.
import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios'
import { httpClient } from '../lib/apiClient'

export interface MockHttpResponse {
  status?: number
  data?: unknown
  headers?: Record<string, string>
  networkError?: boolean
}

export interface MockHttpRequest {
  url: string
  method: string
  data: unknown
  headers: Record<string, string>
  responseType?: string
  withCredentials: boolean
}

type MockResponder =
  | MockHttpResponse
  | ((request: MockHttpRequest) => MockHttpResponse | Promise<MockHttpResponse>)

const defaultAdapter = httpClient.defaults.adapter

function toRequest(config: Parameters<AxiosAdapter>[0]): MockHttpRequest {
  const baseURL = (config.baseURL ?? '').replace(/\/$/, '')
  const url = config.url ?? ''
  const headerValues = config.headers.toJSON()

  return {
    url: /^https?:\/\//i.test(url) ? url : `${baseURL}${url}`,
    method: (config.method ?? 'GET').toUpperCase(),
    data: config.data,
    headers: Object.fromEntries(
      Object.entries(headerValues).map(([key, value]) => [key, String(value)]),
    ),
    responseType: config.responseType,
    withCredentials: Boolean(config.withCredentials),
  }
}

export function mockHttp(
  ...responders: MockResponder[]
): { requests: MockHttpRequest[] } {
  const requests: MockHttpRequest[] = []
  const dynamicResponder =
    responders.length === 1 && typeof responders[0] === 'function'
      ? responders[0]
      : null
  let nextResponder = 0

  const adapter: AxiosAdapter = async (config) => {
    const request = toRequest(config)
    requests.push(request)

    const responder = dynamicResponder ?? responders[nextResponder++]
    const result =
      responder === undefined
        ? { status: 500, data: { detail: 'Unexpected request' } }
        : typeof responder === 'function'
          ? await responder(request)
          : responder

    if (result.networkError) {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    }

    const response: AxiosResponse = {
      data: result.data ?? null,
      status: result.status ?? 200,
      statusText: '',
      // Axios normalizes real response headers to lower case; mirror that here.
      headers: Object.fromEntries(
        Object.entries(result.headers ?? {}).map(([key, value]) => [
          key.toLowerCase(),
          value,
        ]),
      ),
      config,
    }

    if (response.status >= 400) {
      throw new AxiosError(
        `Request failed with status code ${response.status}`,
        AxiosError.ERR_BAD_RESPONSE,
        config,
        null,
        response,
      )
    }

    return response
  }

  httpClient.defaults.adapter = adapter
  return { requests }
}

export function resetHttpAdapter(): void {
  httpClient.defaults.adapter = defaultAdapter
}
