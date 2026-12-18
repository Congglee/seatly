'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { createContext, useContext, useEffect } from 'react'
import type { AuthProfile } from '@/schemas/auth.schema'

interface AuthContextValue {
  profile: AuthProfile
}

const AuthContext = createContext<AuthContextValue | null>(null)

export const useAuth = () => {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}

interface AuthProviderProps {
  profile: AuthProfile
  children: React.ReactNode
}

export default function AuthProvider({ profile, children }: AuthProviderProps) {
  const queryClient = useQueryClient()
  const router = useRouter()

  useEffect(() => {
    const handleUnauthorized = () => {
      queryClient.clear()
      router.replace('/login')
      router.refresh()
    }

    window.addEventListener('seatly:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('seatly:unauthorized', handleUnauthorized)
  }, [queryClient, router])

  return <AuthContext.Provider value={{ profile }}>{children}</AuthContext.Provider>
}
