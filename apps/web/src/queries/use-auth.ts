import type { LoginBodyType, UpdateMeBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import authApi from '@/apis/auth.api'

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

export const useUpdateMeMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: UpdateMeBodyType) => authApi.updateMe(body),
    onSuccess: (profile) => {
      queryClient.setQueryData(['auth', 'me'], profile)
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] })
    },
  })
}
