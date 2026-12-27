import type { NextResponse } from 'next/server'
import envConfig from '@/config/environment'
import {
  GUEST_COOKIE_TAB,
  GUEST_COOKIE_TOKEN,
  LEGACY_GUEST_COOKIE_SESSION,
  LEGACY_GUEST_COOKIE_TOKEN,
} from '@/constants/guest'

const GUEST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24
const GUEST_COOKIE_NAMES = [
  GUEST_COOKIE_TAB,
  GUEST_COOKIE_TOKEN,
  LEGACY_GUEST_COOKIE_SESSION,
  LEGACY_GUEST_COOKIE_TOKEN,
] as const

// The tab cookie points to the guest's payment tab; the token proves access to that tab.
const getCookieOptions = (maxAgeSeconds?: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: envConfig.NODE_ENV === 'production',
  path: '/',
  ...(maxAgeSeconds !== undefined ? { maxAge: maxAgeSeconds } : {}),
})

const clearLegacyGuestCookies = (response: NextResponse) => {
  response.cookies.set(LEGACY_GUEST_COOKIE_SESSION, '', { ...getCookieOptions(0), maxAge: 0 })
  response.cookies.set(LEGACY_GUEST_COOKIE_TOKEN, '', { ...getCookieOptions(0), maxAge: 0 })
}

export const setGuestTabCookies = (response: NextResponse, tabId: string, token: string) => {
  response.cookies.set(GUEST_COOKIE_TAB, tabId, getCookieOptions(GUEST_COOKIE_MAX_AGE_SECONDS))
  response.cookies.set(GUEST_COOKIE_TOKEN, token, getCookieOptions(GUEST_COOKIE_MAX_AGE_SECONDS))
  clearLegacyGuestCookies(response)
}

export const clearGuestTabCookies = (response: NextResponse) => {
  for (const name of GUEST_COOKIE_NAMES) {
    response.cookies.set(name, '', { ...getCookieOptions(0), maxAge: 0 })
  }
}
