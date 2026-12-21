import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'
import { forwardStaffRequest, parseJsonBody, respondForMissingOrExpiredAccessToken } from '@/lib/auth/backend-proxy'
import { clearAuthCookies } from '@/lib/auth/cookies'
import { fetchBackend } from '@/lib/auth/server'

const unauthorized = () => {
  const response = NextResponse.json({ message: 'Session expired.' }, { status: 401 })
  clearAuthCookies(response)
  return response
}

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value

  if (!accessToken) {
    return respondForMissingOrExpiredAccessToken(Boolean(refreshToken))
  }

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

  if (backendResponse.status === 401) {
    return respondForMissingOrExpiredAccessToken(Boolean(refreshToken))
  }

  if (backendResponse.status === 403) {
    // 403 here means the membership or restaurant is inactive, which is not a role permission error.
    return unauthorized()
  }

  const errorPayload = await backendResponse.json().catch(() => ({ message: 'Unable to load account profile.' }))
  return NextResponse.json(errorPayload, { status: backendResponse.status })
}

export async function PATCH(request: NextRequest) {
  const parsedBody = await parseJsonBody(request)

  if (!parsedBody.ok) {
    return parsedBody.response
  }

  return forwardStaffRequest(request, '/auth/me', { method: 'PATCH', body: parsedBody.body })
}
