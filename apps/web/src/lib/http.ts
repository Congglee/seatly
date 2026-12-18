export type ApiErrorPayload = {
  message?: string | string[]
  errors?: Array<{ message?: string; path?: string | string[] }>
  statusCode?: number
  error?: string
}

export class HttpError extends Error {
  status: number
  payload: ApiErrorPayload

  constructor(status: number, payload: ApiErrorPayload, message = 'HTTP Error') {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.payload = payload
  }
}

type RequestOptions = Omit<RequestInit, 'method' | 'body'> & {
  body?: unknown
}

// Login/logout/refresh failures are handled by their callers; they must not trigger the global session-expired event.
const AUTH_ENDPOINTS_WITHOUT_UNAUTHORIZED_EVENT = ['/api/auth/login', '/api/auth/logout', '/api/auth/refresh-token']

const notifyUnauthorized = (path: string) => {
  if (typeof window === 'undefined') return
  if (AUTH_ENDPOINTS_WITHOUT_UNAUTHORIZED_EVENT.some((endpoint) => path.startsWith(endpoint))) return
  window.dispatchEvent(new Event('seatly:unauthorized'))
}

const request = async <T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options?: RequestOptions,
) => {
  const headers = new Headers(options?.headers)
  const isFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData
  let body: BodyInit | undefined

  if (options?.body !== undefined) {
    if (isFormData) {
      body = options.body as FormData
    } else {
      body = JSON.stringify(options.body)
      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/json')
      }
    }
  }

  let response: Response

  try {
    response = await fetch(path, {
      ...options,
      method,
      headers,
      body,
      cache: 'no-store',
      credentials: 'same-origin',
    })
  } catch {
    throw new HttpError(0, { message: 'Không thể kết nối máy chủ. Vui lòng thử lại.' })
  }

  const text = await response.text()
  let payload: ApiErrorPayload | T | null = null

  if (text) {
    try {
      payload = JSON.parse(text) as ApiErrorPayload | T
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      notifyUnauthorized(path)
    }

    throw new HttpError(
      response.status,
      (payload as ApiErrorPayload | null) ?? { message: 'Yêu cầu thất bại.' },
      (payload as ApiErrorPayload | null)?.message?.toString() ?? 'HTTP Error',
    )
  }

  return payload as T
}

export const http = {
  get<T>(path: string, options?: Omit<RequestOptions, 'body'>) {
    return request<T>('GET', path, options)
  },
  post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) {
    return request<T>('POST', path, { ...options, body })
  },
  put<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) {
    return request<T>('PUT', path, { ...options, body })
  },
  patch<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) {
    return request<T>('PATCH', path, { ...options, body })
  },
  delete<T>(path: string, options?: Omit<RequestOptions, 'body'>) {
    return request<T>('DELETE', path, options)
  },
}
