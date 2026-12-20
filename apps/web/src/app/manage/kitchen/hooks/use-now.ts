'use client'

import { useEffect, useState } from 'react'

const DEFAULT_TICK_INTERVAL_MS = 30_000

export const useNow = (intervalMs = DEFAULT_TICK_INTERVAL_MS) => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, intervalMs)

    return () => clearInterval(timer)
  }, [intervalMs])

  return now
}
