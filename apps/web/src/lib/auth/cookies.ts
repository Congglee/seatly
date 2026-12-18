import type { NextResponse } from 'next/server'
import envConfig from '@/config/environment'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'
import type { BackendAuthTokens } from '@/schemas/auth.schema'

// Auth cookies are HttpOnly and scoped to the Next.js origin so client JavaScript never handles tokens.
const getCookieOptions = (expiresAt: Date) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: envConfig.NODE_ENV === 'production',
  path: '/',
  expires: expiresAt,
})

export const setAuthCookies = (response: NextResponse, tokens: BackendAuthTokens) => {
  response.cookies.set(AUTH_COOKIE_ACCESS, tokens.accessToken, getCookieOptions(new Date(tokens.accessTokenExpiresAt)))
  response.cookies.set(
    AUTH_COOKIE_REFRESH,
    tokens.refreshToken,
    getCookieOptions(new Date(tokens.refreshTokenExpiresAt)),
  )
}

export const clearAuthCookies = (response: NextResponse) => {
  response.cookies.set(AUTH_COOKIE_ACCESS, '', {
    ...getCookieOptions(new Date(0)),
    maxAge: 0,
  })
  response.cookies.set(AUTH_COOKIE_REFRESH, '', {
    ...getCookieOptions(new Date(0)),
    maxAge: 0,
  })
}
