import { NextRequest, NextResponse } from 'next/server'
import { setAuthCookies } from '@/lib/auth/cookies'
import { fetchBackend, getBackendProfile } from '@/lib/auth/server'
import type { BackendAuthTokens } from '@/schemas/auth.schema'

// BFF login keeps tokens server-side and returns only a safe profile to the client.
export async function POST(request: NextRequest) {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid login request body.' }, { status: 400 })
  }

  let backendResponse: Response

  try {
    backendResponse = await fetchBackend('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach the authentication service. Please try again.' },
      { status: 503 },
    )
  }

  if (!backendResponse.ok) {
    const errorPayload = await backendResponse.json().catch(() => ({ message: 'Login failed.' }))
    return NextResponse.json(errorPayload, { status: backendResponse.status })
  }

  const tokens = (await backendResponse.json()) as BackendAuthTokens
  const profile = await getBackendProfile(tokens.accessToken)

  if (!profile) {
    return NextResponse.json({ message: 'Unable to load account profile.' }, { status: 502 })
  }

  const response = NextResponse.json({ data: profile, message: 'Login successful.' })
  setAuthCookies(response, tokens)
  return response
}
