import { NextRequest, NextResponse } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'
import { clearAuthCookies } from '@/lib/auth/cookies'
import { AUTH_BACKEND_TIMEOUT_MS, fetchBackend, refreshBackendTokens } from '@/lib/auth/server'

export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value
  let localOnly = false

  try {
    const body = (await request.json()) as { local?: unknown } | null
    localOnly = body?.local === true
  } catch {
    // Normal logout calls send an empty JSON object; allow requests without a body too.
  }

  if (!localOnly) {
    try {
      if (refreshToken) {
        let currentAccessToken = accessToken
        let currentRefreshToken = refreshToken

        if (!currentAccessToken) {
          const renewed = await refreshBackendTokens(currentRefreshToken)

          if (renewed) {
            currentAccessToken = renewed.accessToken
            currentRefreshToken = renewed.refreshToken
          }
        }

        if (currentAccessToken) {
          const logoutResponse = await fetchBackend(
            '/auth/logout',
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${currentAccessToken}` },
              body: JSON.stringify({ refreshToken: currentRefreshToken }),
            },
            { timeoutMs: AUTH_BACKEND_TIMEOUT_MS },
          )

          if (logoutResponse.status === 401 && refreshToken) {
            // Access token may have expired: refresh once, then revoke the newly issued refresh token.
            const renewed = await refreshBackendTokens(refreshToken)

            if (renewed) {
              await fetchBackend(
                '/auth/logout',
                {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${renewed.accessToken}` },
                  body: JSON.stringify({ refreshToken: renewed.refreshToken }),
                },
                { timeoutMs: AUTH_BACKEND_TIMEOUT_MS },
              )
            }
          }
        }
      }
    } catch {
      // Clearing browser cookies is still required even if backend revocation fails.
    }
  }

  const response = NextResponse.json({ message: 'Logged out successfully.' })
  clearAuthCookies(response)
  return response
}
