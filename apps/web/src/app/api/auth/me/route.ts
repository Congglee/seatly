import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'
import { clearAuthCookies, setAuthCookies } from '@/lib/auth/cookies'
import { fetchBackend } from '@/lib/auth/server'
import type { BackendAuthTokens } from '@/schemas/auth.schema'

const unauthorized = () => {
  const response = NextResponse.json({ message: 'Session expired.' }, { status: 401 })
  clearAuthCookies(response)
  return response
}

const withAuthCookies = (body: unknown, status: number, tokens: BackendAuthTokens) => {
  const response = NextResponse.json(body, { status })
  setAuthCookies(response, tokens)
  return response
}

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value

  if (accessToken) {
    let backendResponse: Response

    try {
      backendResponse = await fetchBackend('/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
    } catch {
      return NextResponse.json(
        { message: 'Unable to reach the authentication service. Please try again.' },
        { status: 503 },
      )
    }

    if (backendResponse.ok) {
      return NextResponse.json({ data: await backendResponse.json() })
    }

    if (backendResponse.status !== 401) {
      if (backendResponse.status === 403) {
        // 403 here means the membership or restaurant is inactive, which is not a role permission error.
        return unauthorized()
      }

      const errorPayload = await backendResponse.json().catch(() => ({ message: 'Unable to load account profile.' }))
      return NextResponse.json(errorPayload, { status: backendResponse.status })
    }
  }

  if (!refreshToken) {
    return unauthorized()
  }

  // Missing or expired access token: rotate the refresh token once and retry the profile request.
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
      return unauthorized()
    }

    const errorPayload = await refreshResponse.json().catch(() => ({ message: 'Unable to refresh session.' }))
    return NextResponse.json(errorPayload, { status: refreshResponse.status })
  }

  const tokens = (await refreshResponse.json()) as BackendAuthTokens

  let profileResponse: Response

  try {
    profileResponse = await fetchBackend('/auth/me', {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    })
  } catch {
    // The old refresh token is already rotated, so keep the replacement cookies even when the profile request fails.
    return withAuthCookies({ message: 'Unable to reach the authentication service. Please try again.' }, 503, tokens)
  }

  if (!profileResponse.ok) {
    if (profileResponse.status === 401 || profileResponse.status === 403) {
      return unauthorized()
    }

    const errorPayload = await profileResponse.json().catch(() => ({ message: 'Unable to load account profile.' }))
    return withAuthCookies(errorPayload, profileResponse.status, tokens)
  }

  return withAuthCookies({ data: await profileResponse.json() }, 200, tokens)
}

export async function PATCH(request: NextRequest) {
  const parsedBody = await parseJsonBody(request)

  if (!parsedBody.ok) {
    return parsedBody.response
  }

  return forwardStaffRequest(request, '/auth/me', { method: 'PATCH', body: parsedBody.body })
}
