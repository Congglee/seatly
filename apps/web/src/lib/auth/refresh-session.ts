import { withAuthRefreshLock } from '@/lib/auth/refresh-lock'
import { HttpError, type ApiErrorPayload } from '@/lib/http-error'

const REFRESH_REQUEST_TIMEOUT_MS = 20_000
const REFRESH_LOCK_WAIT_TIMEOUT_MS = 20_000
const REFRESH_CONFLICT_RETRY_DELAY_MS = 300
const CLEAR_LOCAL_SESSION_TIMEOUT_MS = 5_000

type RefreshAttemptResult =
  | { ok: true }
  | {
      ok: false
      status: number
      error: HttpError
    }

let authGeneration = 0
let activeRefresh: Promise<void> | null = null

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

const timeoutError = () => new HttpError(408, { message: 'Session restore timeout.' }, 'Session restore timeout.')

const networkError = () => new HttpError(0, { message: 'Không thể kết nối máy chủ. Vui lòng thử lại.' })

const parsePayload = (text: string): ApiErrorPayload | null => {
  if (!text) return null

  try {
    const parsed = JSON.parse(text) as unknown

    if (!parsed || typeof parsed !== 'object') {
      return null
    }

    return parsed as ApiErrorPayload
  } catch {
    return null
  }
}

const getPayloadMessage = (payload: ApiErrorPayload | null) => {
  if (typeof payload?.message === 'string') return payload.message
  if (Array.isArray(payload?.message)) return payload.message[0]
  return 'Unable to refresh session.'
}

const postRefreshOnce = async (): Promise<RefreshAttemptResult> => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REFRESH_REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch('/api/auth/refresh-token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
    const text = await response.text()
    const payload = parsePayload(text)

    if (response.ok) {
      return { ok: true }
    }

    return {
      ok: false,
      status: response.status,
      error: new HttpError(
        response.status,
        payload ?? { message: 'Unable to refresh session.' },
        getPayloadMessage(payload),
      ),
    }
  } catch {
    if (controller.signal.aborted) {
      return {
        ok: false,
        status: 408,
        error: timeoutError(),
      }
    }

    return {
      ok: false,
      status: 0,
      error: networkError(),
    }
  } finally {
    clearTimeout(timeoutId)
  }
}

const clearLocalSession = async () => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), CLEAR_LOCAL_SESSION_TIMEOUT_MS)

  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ local: true }),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
    await response.text()
  } catch {
    // Cookie cleanup is best-effort; the login flow can clear a stale cookie on the next attempt.
  } finally {
    clearTimeout(timeoutId)
  }
}

const performRefresh = async () => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await postRefreshOnce()

    if (result.ok) {
      authGeneration += 1
      return
    }

    if (result.status === 409 && attempt === 0) {
      // A concurrent refresh may have rotated the token; retry once with the current cookie before clearing.
      await delay(REFRESH_CONFLICT_RETRY_DELAY_MS)
      continue
    }

    if (result.status === 409) {
      await clearLocalSession()
      throw new HttpError(401, { message: 'Session expired.' }, 'Session expired.')
    }

    throw result.error
  }

  throw timeoutError()
}

const isAbortError = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error && (error as { name?: unknown }).name === 'AbortError'

const runRefreshWithLock = async () => {
  const lockController = new AbortController()
  let lockTimeoutId: ReturnType<typeof setTimeout> | undefined = setTimeout(
    () => lockController.abort(),
    REFRESH_LOCK_WAIT_TIMEOUT_MS,
  )

  try {
    await withAuthRefreshLock(
      () => {
        if (lockTimeoutId !== undefined) {
          clearTimeout(lockTimeoutId)
          lockTimeoutId = undefined
        }

        return performRefresh()
      },
      { signal: lockController.signal },
    )
  } catch (error) {
    if (isAbortError(error)) {
      throw timeoutError()
    }

    throw error
  } finally {
    if (lockTimeoutId !== undefined) {
      clearTimeout(lockTimeoutId)
    }
  }
}

export const getAuthGeneration = () => authGeneration

export const refreshStaffSession = (expectedGeneration?: number) => {
  if (expectedGeneration !== undefined && expectedGeneration !== authGeneration) {
    return Promise.resolve()
  }

  if (activeRefresh) {
    return activeRefresh
  }

  activeRefresh = runRefreshWithLock().finally(() => {
    activeRefresh = null
  })

  return activeRefresh
}
