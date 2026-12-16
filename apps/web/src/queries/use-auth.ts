'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import authApi from '@/apis/auth.api'
import type { LoginBodyType } from '@/schemas/auth.schema'

export const useLoginMutation = () => {
  return useMutation({
    mutationFn: (body: LoginBodyType) => authApi.login(body),
  })
}

export const useLogoutMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      queryClient.clear()
    },
  })
}

export const useMeQuery = () => {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => (await authApi.me()).data,
    staleTime: 60_000,
  })
}
