import { NextRequest, NextResponse } from 'next/server'
import { fetchBackend } from '@/lib/auth/server'
import { setGuestSessionCookies } from '@/lib/guest/cookies'

export const POST = async (request: NextRequest) => {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 })
  }

  let backendResponse: Response

  try {
    backendResponse = await fetchBackend('/guest/sessions', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }

  const payload = (await backendResponse.json().catch(() => null)) as unknown

  if (!backendResponse.ok) {
    return NextResponse.json(payload ?? { message: 'Unable to open table session.' }, {
      status: backendResponse.status,
    })
  }

  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ message: 'Unable to open table session.' }, { status: 502 })
  }

  const sessionPayload = { ...(payload as Record<string, unknown>) }
  const guestSessionToken = sessionPayload.guestSessionToken
  delete sessionPayload.guestSessionToken
  delete sessionPayload.guestSessionTokenExpiresAt
  const sessionId = typeof sessionPayload.id === 'string' ? sessionPayload.id : null

  if (!sessionId || typeof guestSessionToken !== 'string') {
    return NextResponse.json({ message: 'Unable to open table session.' }, { status: 502 })
  }

  const response = NextResponse.json(sessionPayload)
  setGuestSessionCookies(response, sessionId, guestSessionToken)

  return response
}
