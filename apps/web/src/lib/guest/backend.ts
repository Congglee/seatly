import { NextRequest, NextResponse } from 'next/server'
import { GUEST_COOKIE_SESSION } from '@/constants/guest'
import { clearGuestSessionCookie } from '@/lib/guest/cookies'
import { fetchBackend } from '@/lib/auth/server'

export const forwardGuestSessionRequest = async (
  request: NextRequest,
  buildPath: (sessionId: string) => string,
  init: RequestInit = {},
) => {
  const sessionId = request.cookies.get(GUEST_COOKIE_SESSION)?.value

  if (!sessionId) {
    return NextResponse.json({ message: 'Guest session not found.' }, { status: 401 })
  }

  let backendResponse: Response

  try {
    backendResponse = await fetchBackend(buildPath(encodeURIComponent(sessionId)), init)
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
    (backendResponse.status === 409 && errorMessage === 'Error.SessionClosed')

  if (shouldClearGuestSession) {
    clearGuestSessionCookie(response)
  }

  return response
}
