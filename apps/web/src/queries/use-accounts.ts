import type { CreateStaffAccountBodyType, StaffAccountType, UpdateStaffAccountBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import accountsApi from '@/apis/accounts.api'
import { guardrailsQueryKeys } from '@/queries/use-guardrails'

export const accountQueryKeys = {
  root: ['accounts'] as const,
  list: ['accounts', 'list'] as const,
}

const useInvalidateAccounts = () => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.root }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.limits }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.auditRoot }),
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
    ])
}

export const useStaffAccountsQuery = () => {
  return useQuery({
    queryKey: accountQueryKeys.list,
    queryFn: async () => (await accountsApi.list()).accounts,
  })
}

export const useCreateStaffAccountMutation = () => {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: (body: CreateStaffAccountBodyType) => accountsApi.create(body),
    onSuccess: invalidate,
  })
}

export const useUpdateStaffAccountMutation = () => {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateStaffAccountBodyType }) => accountsApi.update(id, body),
    onSuccess: (account: StaffAccountType) => invalidate().then(() => account),
  })
}
