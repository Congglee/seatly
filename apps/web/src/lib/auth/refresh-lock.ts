const REFRESH_LOCK_NAME = 'seatly-auth-refresh'

interface AuthRefreshLockOptions {
  signal?: AbortSignal
}

// Serialize refresh-triggering requests across tabs; backend rotation still enforces single-use tokens.
export const withAuthRefreshLock = async <T>(task: () => Promise<T>, options?: AuthRefreshLockOptions): Promise<T> => {
  const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks

  if (!lockManager) {
    return task()
  }

  if (!options?.signal) {
    return lockManager.request(REFRESH_LOCK_NAME, () => task())
  }

  return lockManager.request(REFRESH_LOCK_NAME, { signal: options.signal }, () => task())
}
