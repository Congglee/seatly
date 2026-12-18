const REFRESH_LOCK_NAME = 'seatly-auth-refresh'

// Serialize refresh-triggering requests across tabs; backend rotation still enforces single-use tokens.
export const withAuthRefreshLock = async <T>(task: () => Promise<T>): Promise<T> => {
  const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks

  if (!lockManager) {
    return task()
  }

  return lockManager.request(REFRESH_LOCK_NAME, () => task())
}
