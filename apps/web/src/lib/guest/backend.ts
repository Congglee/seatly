import { NextRequest, NextResponse } from 'next/server'
import { GUEST_COOKIE_SESSION, GUEST_COOKIE_TOKEN } from '@/constants/guest'
import { clearGuestSessionCookies } from '@/lib/guest/cookies'
import { fetchBackend } from '@/lib/auth/server'

const INVALID_GUEST_TOKEN_MESSAGES = new Set(['Error.MissingGuestSessionToken', 'Error.InvalidGuestSessionToken'])

export const forwardGuestSessionRequest = async (
  request: NextRequest,
  buildPath: (sessionId: string) => string,
  init: RequestInit = {},
) => {
  const sessionId = request.cookies.get(GUEST_COOKIE_SESSION)?.value
  const guestToken = request.cookies.get(GUEST_COOKIE_TOKEN)?.value

  if (!sessionId || !guestToken) {
    const response = NextResponse.json({ message: 'Guest session not found.' }, { status: 401 })

    if (sessionId || guestToken) {
      clearGuestSessionCookies(response)
    }

    return response
  }

  let backendResponse: Response

  try {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${guestToken}`)
    backendResponse = await fetchBackend(buildPath(encodeURIComponent(sessionId)), { ...init, headers })
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }

  const payload = (await backendResponse.json().catch(() => null)) as unknown
  const response = NextResponse.json(payload ?? { message: 'Unable to load guest session.' }, {
    status: backendResponse.status,
  })
  const errorMessage =
    payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
      ? payload.message
      : null
  const shouldClearGuestSession =
    (backendResponse.status === 404 && errorMessage === 'Error.SessionNotFound') ||
    (backendResponse.status === 409 && errorMessage === 'Error.SessionClosed') ||
    (backendResponse.status === 401 && errorMessage !== null && INVALID_GUEST_TOKEN_MESSAGES.has(errorMessage))

  if (shouldClearGuestSession) {
    clearGuestSessionCookies(response)
  }

  return response
}
