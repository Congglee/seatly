import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'
import { clearAuthCookies, setAuthCookies } from '@/lib/auth/cookies'
import { fetchBackend } from '@/lib/auth/server'
import type { BackendAuthTokens } from '@/schemas/auth.schema'

interface ForwardStaffRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  formData?: FormData
}

const unauthorizedResponse = () => {
  const response = NextResponse.json({ message: 'Session expired.' }, { status: 401 })
  clearAuthCookies(response)
  return response
}

const toNextResponse = async (backendResponse: Response, tokens?: BackendAuthTokens) => {
  const payload = (await backendResponse.json().catch(() => null)) as unknown
  const response = NextResponse.json(payload ?? { message: 'Backend request failed.' }, {
    status: backendResponse.status,
  })

  if (tokens) {
    setAuthCookies(response, tokens)
  }

  return response
}

export const parseJsonBody = async (request: NextRequest) => {
  try {
    return { ok: true, body: (await request.json()) as unknown }
  } catch {
    return { ok: false, response: NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }) }
  }
}

// Business BFF routes share the same access-token refresh flow as /api/auth/me.
export const forwardStaffRequest = async (
  request: NextRequest,
  path: string,
  options: ForwardStaffRequestOptions = {},
) => {
  const method = options.method ?? 'GET'
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value
  const backendInit: RequestInit = {
    method,
    ...(options.formData !== undefined
      ? { body: options.formData }
      : options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
  }

  const callBackend = (token: string) => {
    const headers = new Headers()
    headers.set('Authorization', `Bearer ${token}`)
    return fetchBackend(path, { ...backendInit, headers })
  }

  if (accessToken) {
    try {
      const backendResponse = await callBackend(accessToken)

      if (backendResponse.status !== 401) {
        return await toNextResponse(backendResponse)
      }
    } catch {
      return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
    }
  }

  if (!refreshToken) {
    return unauthorizedResponse()
  }

  let refreshResponse: Response

  try {
    refreshResponse = await fetchBackend('/auth/refresh-token', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    })
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach the authentication service. Please try again.' },
      { status: 503 },
    )
  }

  if (!refreshResponse.ok) {
    if (refreshResponse.status === 409) {
      return NextResponse.json({ message: 'Session refresh conflict.' }, { status: 409 })
    }

    if (refreshResponse.status === 401 || refreshResponse.status === 403) {
      return unauthorizedResponse()
    }

    const errorPayload = (await refreshResponse
      .json()
      .catch(() => ({ message: 'Unable to refresh session.' }))) as unknown
    return NextResponse.json(errorPayload, { status: refreshResponse.status })
  }

  const tokens = (await refreshResponse.json()) as BackendAuthTokens

  try {
    const backendResponse = await callBackend(tokens.accessToken)

    if (backendResponse.status === 401) {
      return unauthorizedResponse()
    }

    return await toNextResponse(backendResponse, tokens)
  } catch {
    const response = NextResponse.json(
      { message: 'Unable to reach the backend service. Please try again.' },
      { status: 503 },
    )
    setAuthCookies(response, tokens)
    return response
  }
}
