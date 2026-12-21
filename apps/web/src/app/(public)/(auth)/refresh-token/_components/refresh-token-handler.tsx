'use client'

import Loader from '@/components/loader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { refreshStaffSession } from '@/lib/auth/refresh-session'
import { http, HttpError } from '@/lib/http'
import { getAuthErrorMessage } from '@/lib/utils/auth-error'
import { getSafeRedirectPath } from '@/lib/utils/redirect'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

interface RefreshTokenHandlerProps {
  redirectTo?: string
}

export default function RefreshTokenHandler({ redirectTo }: RefreshTokenHandlerProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const startedRef = useRef(false)
  const aliveRef = useRef(true)
  const inFlightRef = useRef(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(true)
  const [isClearingSession, setIsClearingSession] = useState(false)

  const refreshSession = useCallback(async () => {
    if (inFlightRef.current) return

    inFlightRef.current = true
    setIsRefreshing(true)

    try {
      await refreshStaffSession()

      if (!aliveRef.current) return

      queryClient.clear()
      router.replace(getSafeRedirectPath(redirectTo) ?? '/')
      router.refresh()
    } catch (error) {
      if (!aliveRef.current) return

      if (error instanceof HttpError && (error.status === 401 || error.status === 403)) {
        queryClient.clear()
        router.replace('/login')
        router.refresh()
        return
      }

      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      inFlightRef.current = false
      if (aliveRef.current) {
        setIsRefreshing(false)
      }
    }
  }, [queryClient, redirectTo, router])

  useEffect(() => {
    // Keep a single refresh request during React Strict Mode's double Effect invocation.
    aliveRef.current = true

    if (!startedRef.current) {
      startedRef.current = true
      void refreshSession()
    }

    return () => {
      aliveRef.current = false
    }
  }, [refreshSession])

  const handleLoginAgain = async () => {
    if (isClearingSession || isRefreshing) return
    setIsClearingSession(true)

    try {
      await http.post('/api/auth/logout', {})
    } catch (error) {
      if (!aliveRef.current) return
      setErrorMessage(getAuthErrorMessage(error))
      setIsClearingSession(false)
      return
    }

    if (!aliveRef.current) return
    queryClient.clear()
    router.replace('/login')
    router.refresh()
  }

  if (errorMessage) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl">Không thể khôi phục phiên đăng nhập</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground" role="alert">
            {errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button type="button" disabled={isRefreshing || isClearingSession} onClick={() => void refreshSession()}>
              {isRefreshing ? 'Đang thử lại...' : 'Thử lại'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isClearingSession || isRefreshing}
              onClick={() => void handleLoginAgain()}
            >
              {isClearingSession ? 'Đang chuyển...' : 'Đăng nhập lại'}
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return <Loader fullPage message="Đang khôi phục phiên đăng nhập..." />
}
