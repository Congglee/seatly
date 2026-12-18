import { NextRequest, NextResponse } from 'next/server'
import { fetchBackend } from '@/lib/auth/server'
import { setGuestSessionCookie } from '@/lib/guest/cookies'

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

  const response = NextResponse.json(payload)
  const sessionId =
    payload && typeof payload === 'object' && 'id' in payload && typeof payload.id === 'string' ? payload.id : null

  if (sessionId) {
    setGuestSessionCookie(response, sessionId)
  }

  return response
}
