import { cache } from 'react'
import { cookies } from 'next/headers'
import envConfig from '@/config/environment'
import { AUTH_COOKIE_ACCESS } from '@/constants/auth'
import type { AuthProfile, BackendAuthTokens } from '@/schemas/auth.schema'

// Server-only NestJS base URL; the browser only calls same-origin Next.js BFF routes.
const API_BASE_URL = envConfig.NEXT_PUBLIC_API_URL.replace(/\/$/, '')

export const fetchBackend = (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers)

  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  })
}

export const getBackendProfile = async (accessToken: string): Promise<AuthProfile | null> => {
  try {
    const response = await fetchBackend('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })

    if (!response.ok) {
      return null
    }

    return (await response.json()) as AuthProfile
  } catch {
    return null
  }
}

export const refreshBackendTokens = async (refreshToken: string): Promise<BackendAuthTokens | null> => {
  try {
    const response = await fetchBackend('/auth/refresh-token', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    })

    if (!response.ok) {
      return null
    }

    return (await response.json()) as BackendAuthTokens
  } catch {
    return null
  }
}

export const getCurrentProfile = cache(async (): Promise<AuthProfile | null> => {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(AUTH_COOKIE_ACCESS)?.value

  if (!accessToken) {
    return null
  }

  return getBackendProfile(accessToken)
})
