import type { StaffOpenSessionBodyType, UpdateSessionDisplayNameBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import sessionsApi from '@/apis/sessions.api'
import tablesApi from '@/apis/tables.api'

const TABLES_KEY = ['tables'] as const

export const useTablesQuery = () => {
  return useQuery({
    queryKey: TABLES_KEY,
    queryFn: async () => (await tablesApi.list()).tables,
  })
}

export const useCreateTableMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: tablesApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
  })
}

export const useUpdateTableMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof tablesApi.update>[1] }) =>
      tablesApi.update(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
  })
}

export const useOpenStaffSessionMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: StaffOpenSessionBodyType) => sessionsApi.open(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
  })
}

export const useUpdateSessionDisplayNameMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSessionDisplayNameBodyType }) =>
      sessionsApi.updateDisplayName(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
  })
}
