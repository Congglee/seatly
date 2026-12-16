'use client'

import Loader from '@/components/loader'
import { http } from '@/lib/http'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

const getSafeRedirectPath = (value?: string) => {
  if (!value || typeof value !== 'string') return '/'
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/'
  return value
}

export default function RefreshTokenHandler({ redirectTo }: { redirectTo?: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const startedRef = useRef(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    // Keep a single refresh request during React Strict Mode's double Effect invocation.
    aliveRef.current = true

    if (!startedRef.current) {
      startedRef.current = true

      http
        .post('/api/auth/refresh-token', {})
        .then(() => {
          if (!aliveRef.current) return
          queryClient.clear()
          router.replace(getSafeRedirectPath(redirectTo))
          router.refresh()
        })
        .catch(() => {
          if (!aliveRef.current) return
          queryClient.clear()
          router.replace('/login')
          router.refresh()
        })
    }

    return () => {
      aliveRef.current = false
    }
  }, [queryClient, redirectTo, router])

  return <Loader fullPage message="Đang khôi phục phiên đăng nhập..." />
}
