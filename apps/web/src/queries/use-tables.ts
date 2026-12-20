import type {
  MoveSessionTableBodyType,
  StaffOpenSessionBodyType,
  UpdateSessionDisplayNameBodyType,
} from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import sessionsApi from '@/apis/sessions.api'
import tablesApi from '@/apis/tables.api'
import { guardrailsQueryKeys } from '@/queries/use-guardrails'

const TABLES_KEY = ['tables'] as const

const useInvalidateTables = () => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.limits }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.auditRoot }),
    ])
}

export const useTablesQuery = () => {
  return useQuery({
    queryKey: TABLES_KEY,
    queryFn: async () => (await tablesApi.list()).tables,
  })
}

export const useCreateTableMutation = () => {
  const invalidate = useInvalidateTables()
  return useMutation({
    mutationFn: tablesApi.create,
    onSuccess: invalidate,
  })
}

export const useUpdateTableMutation = () => {
  const invalidate = useInvalidateTables()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof tablesApi.update>[1] }) =>
      tablesApi.update(id, body),
    onSuccess: invalidate,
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

export const useMoveSessionTableMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MoveSessionTableBodyType }) => sessionsApi.moveTable(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
  })
}
