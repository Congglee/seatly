import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_REFRESH } from '@/constants/auth'
import { clearAuthCookies, setAuthCookies } from '@/lib/auth/cookies'
import { AUTH_BACKEND_TIMEOUT_MS, fetchBackend } from '@/lib/auth/server'
import type { BackendAuthTokens } from '@/schemas/auth.schema'

export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value

  if (!refreshToken) {
    const response = NextResponse.json({ message: 'Missing refresh token.' }, { status: 401 })
    clearAuthCookies(response)
    return response
  }

  let backendResponse: Response

  try {
    backendResponse = await fetchBackend(
      '/auth/refresh-token',
      {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      },
      { timeoutMs: AUTH_BACKEND_TIMEOUT_MS },
    )
  } catch {
    // Transient backend failures keep cookies so the client can retry when the API is reachable again.
    return NextResponse.json(
      { message: 'Unable to reach the authentication service. Please try again.' },
      { status: 503 },
    )
  }

  if (!backendResponse.ok) {
    if (backendResponse.status === 409) {
      // A concurrent refresh already rotated this token; keep cookies so a stale response cannot clear the winner.
      return NextResponse.json({ message: 'Session refresh conflict.' }, { status: 409 })
    }

    if (backendResponse.status === 401 || backendResponse.status === 403) {
      // The backend rotates refresh tokens on every use, so an invalid or reused token ends the session.
      const response = NextResponse.json({ message: 'Session expired.' }, { status: 401 })
      clearAuthCookies(response)
      return response
    }

    const errorPayload = await backendResponse.json().catch(() => ({ message: 'Unable to refresh session.' }))
    return NextResponse.json(errorPayload, { status: backendResponse.status })
  }

  const tokens = (await backendResponse.json()) as BackendAuthTokens
  const response = NextResponse.json({
    data: {
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
    },
  })
  setAuthCookies(response, tokens)
  return response
}
