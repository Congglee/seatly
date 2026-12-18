import type { NextResponse } from 'next/server'
import envConfig from '@/config/environment'
import { GUEST_COOKIE_SESSION } from '@/constants/guest'

// The guest cookie is only a pointer to the shared table session, not a device identity.
const getCookieOptions = (maxAgeSeconds?: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: envConfig.NODE_ENV === 'production',
  path: '/',
  ...(maxAgeSeconds !== undefined ? { maxAge: maxAgeSeconds } : {}),
})

export const setGuestSessionCookie = (response: NextResponse, sessionId: string) => {
  response.cookies.set(GUEST_COOKIE_SESSION, sessionId, getCookieOptions(60 * 60 * 24))
}

export const clearGuestSessionCookie = (response: NextResponse) => {
  response.cookies.set(GUEST_COOKIE_SESSION, '', { ...getCookieOptions(0), maxAge: 0 })
}
