import type { NextResponse } from 'next/server'
import envConfig from '@/config/environment'
import { GUEST_COOKIE_SESSION, GUEST_COOKIE_TOKEN } from '@/constants/guest'

const GUEST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24

// The session cookie points to the shared table session; the token proves Guest access to that session.
const getCookieOptions = (maxAgeSeconds?: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: envConfig.NODE_ENV === 'production',
  path: '/',
  ...(maxAgeSeconds !== undefined ? { maxAge: maxAgeSeconds } : {}),
})

export const setGuestSessionCookies = (response: NextResponse, sessionId: string, token: string) => {
  response.cookies.set(GUEST_COOKIE_SESSION, sessionId, getCookieOptions(GUEST_COOKIE_MAX_AGE_SECONDS))
  response.cookies.set(GUEST_COOKIE_TOKEN, token, getCookieOptions(GUEST_COOKIE_MAX_AGE_SECONDS))
}

export const clearGuestSessionCookies = (response: NextResponse) => {
  response.cookies.set(GUEST_COOKIE_SESSION, '', { ...getCookieOptions(0), maxAge: 0 })
  response.cookies.set(GUEST_COOKIE_TOKEN, '', { ...getCookieOptions(0), maxAge: 0 })
}
