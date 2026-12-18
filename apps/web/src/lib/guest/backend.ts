import { NextRequest, NextResponse } from 'next/server'
import { GUEST_COOKIE_SESSION } from '@/constants/guest'
import { clearGuestSessionCookie } from '@/lib/guest/cookies'
import { fetchBackend } from '@/lib/auth/server'

export const forwardGuestSessionRequest = async (request: NextRequest, buildPath: (sessionId: string) => string) => {
  const sessionId = request.cookies.get(GUEST_COOKIE_SESSION)?.value

  if (!sessionId) {
    return NextResponse.json({ message: 'Guest session not found.' }, { status: 401 })
  }

  let backendResponse: Response

  try {
    backendResponse = await fetchBackend(buildPath(encodeURIComponent(sessionId)))
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }

  const payload = (await backendResponse.json().catch(() => null)) as unknown
  const response = NextResponse.json(payload ?? { message: 'Unable to load guest session.' }, {
    status: backendResponse.status,
  })

  if (backendResponse.status === 404 || backendResponse.status === 409) {
    clearGuestSessionCookie(response)
  }

  return response
}
