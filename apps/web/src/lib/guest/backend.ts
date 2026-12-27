import { NextRequest, NextResponse } from 'next/server'
import {
  GUEST_COOKIE_TAB,
  GUEST_COOKIE_TOKEN,
  LEGACY_GUEST_COOKIE_SESSION,
  LEGACY_GUEST_COOKIE_TOKEN,
} from '@/constants/guest'
import { clearGuestTabCookies, setGuestTabCookies } from '@/lib/guest/cookies'
import { fetchBackend } from '@/lib/auth/server'

const INVALID_GUEST_TOKEN_MESSAGES = new Set(['Error.MissingGuestSessionToken', 'Error.InvalidGuestSessionToken'])
const MISSING_GUEST_TAB_MESSAGES = new Set(['Error.SessionNotFound', 'Error.BillTabNotFound'])

const getPayloadErrorMessage = (payload: unknown) =>
  payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
    ? payload.message
    : null

export const forwardGuestTabRequest = async (
  request: NextRequest,
  buildPath: (tabId: string) => string,
  init: RequestInit = {},
) => {
  const tabId = request.cookies.get(GUEST_COOKIE_TAB)?.value
  const guestToken = request.cookies.get(GUEST_COOKIE_TOKEN)?.value
  const hasLegacyCookies = Boolean(
    request.cookies.get(LEGACY_GUEST_COOKIE_SESSION)?.value || request.cookies.get(LEGACY_GUEST_COOKIE_TOKEN)?.value,
  )

  if (!tabId || !guestToken) {
    const response = NextResponse.json({ message: 'Guest tab not found.' }, { status: 401 })

    if (tabId || guestToken || hasLegacyCookies) {
      clearGuestTabCookies(response)
    }

    return response
  }

  let backendResponse: Response

  try {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${guestToken}`)
    backendResponse = await fetchBackend(buildPath(encodeURIComponent(tabId)), { ...init, headers })
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }

  const payload = (await backendResponse.json().catch(() => null)) as unknown
  const response = NextResponse.json(payload ?? { message: 'Unable to load guest tab.' }, {
    status: backendResponse.status,
  })
  const errorMessage = getPayloadErrorMessage(payload)
  const shouldClearGuestTab =
    (backendResponse.status === 404 && errorMessage !== null && MISSING_GUEST_TAB_MESSAGES.has(errorMessage)) ||
    (backendResponse.status === 401 && errorMessage !== null && INVALID_GUEST_TOKEN_MESSAGES.has(errorMessage))

  if (shouldClearGuestTab) {
    clearGuestTabCookies(response)
  }

  return response
}

export const forwardGuestTabEntry = async (path: string, init: RequestInit = {}) => {
  let backendResponse: Response

  try {
    backendResponse = await fetchBackend(path, init)
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }

  const payload = (await backendResponse.json().catch(() => null)) as unknown

  if (!backendResponse.ok) {
    return NextResponse.json(payload ?? { message: 'Unable to open payment tab.' }, {
      status: backendResponse.status,
    })
  }

  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ message: 'Unable to open payment tab.' }, { status: 502 })
  }

  const entryPayload = { ...(payload as Record<string, unknown>) }
  const guestSessionToken = entryPayload.guestSessionToken
  const tab = entryPayload.tab
  delete entryPayload.guestSessionToken
  delete entryPayload.guestSessionTokenExpiresAt
  const tabId =
    tab && typeof tab === 'object' && 'id' in tab && typeof (tab as { id?: unknown }).id === 'string'
      ? (tab as { id: string }).id
      : null

  if (!tabId || typeof guestSessionToken !== 'string') {
    return NextResponse.json({ message: 'Unable to open payment tab.' }, { status: 502 })
  }

  const response = NextResponse.json(entryPayload)
  setGuestTabCookies(response, tabId, guestSessionToken)

  return response
}
