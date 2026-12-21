import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH, AUTH_REFRESH_REQUIRED_HEADER } from '@/constants/auth'
import { clearAuthCookies } from '@/lib/auth/cookies'
import { fetchBackend } from '@/lib/auth/server'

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

export const refreshRequiredResponse = () => {
  const response = NextResponse.json({ message: 'Session expired.' }, { status: 401 })
  response.headers.set(AUTH_REFRESH_REQUIRED_HEADER, '1')
  return response
}

export const respondForMissingOrExpiredAccessToken = (hasRefreshToken: boolean) =>
  hasRefreshToken ? refreshRequiredResponse() : unauthorizedResponse()

const toNextResponse = async (backendResponse: Response) => {
  const payload = (await backendResponse.json().catch(() => null)) as unknown
  return NextResponse.json(payload ?? { message: 'Backend request failed.' }, {
    status: backendResponse.status,
  })
}

export const parseJsonBody = async (request: NextRequest) => {
  try {
    return { ok: true, body: (await request.json()) as unknown }
  } catch {
    return { ok: false, response: NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }) }
  }
}

// Business BFF routes never rotate refresh tokens; the browser client refreshes once and retries the request.
export const forwardStaffRequest = async (
  request: NextRequest,
  path: string,
  options: ForwardStaffRequestOptions = {},
) => {
  const method = options.method ?? 'GET'
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value

  if (!accessToken) {
    return respondForMissingOrExpiredAccessToken(Boolean(refreshToken))
  }

  const headers = new Headers()
  headers.set('Authorization', `Bearer ${accessToken}`)
  const backendInit: RequestInit = {
    method,
    headers,
    ...(options.formData !== undefined
      ? { body: options.formData }
      : options.body !== undefined
        ? { body: JSON.stringify(options.body) }
        : {}),
  }

  try {
    const backendResponse = await fetchBackend(path, backendInit)

    if (backendResponse.status === 401) {
      return respondForMissingOrExpiredAccessToken(Boolean(refreshToken))
    }

    return await toNextResponse(backendResponse)
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }
}
