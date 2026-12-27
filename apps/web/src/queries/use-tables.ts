import type {
  CreateBillTabBodyType,
  MoveSessionTableBodyType,
  RenameBillTabBodyType,
  StaffOpenSessionBodyType,
  UpdateSessionDisplayNameBodyType,
} from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import sessionsApi from '@/apis/sessions.api'
import tablesApi from '@/apis/tables.api'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { guardrailsQueryKeys } from '@/queries/use-guardrails'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'

const TABLES_KEY = ['tables'] as const

export const sessionQueryKeys = {
  root: ['sessions'] as const,
  detail: (sessionId: string) => ['sessions', 'detail', sessionId] as const,
}

const useInvalidateTables = () => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.limits }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.auditRoot }),
    ])
}

const useInvalidateSessionViews = () => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: sessionQueryKeys.root }),
      queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
      queryClient.invalidateQueries({ queryKey: ['orders'] }),
      queryClient.invalidateQueries({ queryKey: ['service-requests'] }),
      queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot }),
      queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root }),
    ])
}

export const useTablesQuery = () => {
  return useQuery({
    queryKey: TABLES_KEY,
    queryFn: async () => (await tablesApi.list()).tables,
  })
}

export const useStaffSessionQuery = (sessionId: string | null) => {
  return useQuery({
    queryKey: sessionQueryKeys.detail(sessionId ?? ''),
    queryFn: () => sessionsApi.get(sessionId as string),
    enabled: Boolean(sessionId),
    retry: false,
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
  const invalidate = useInvalidateSessionViews()
  return useMutation({
    mutationFn: (body: StaffOpenSessionBodyType) => sessionsApi.open(body),
    onSuccess: invalidate,
  })
}

export const useUpdateSessionDisplayNameMutation = () => {
  const invalidate = useInvalidateSessionViews()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSessionDisplayNameBodyType }) =>
      sessionsApi.updateDisplayName(id, body),
    onSuccess: invalidate,
  })
}

export const useMoveSessionTableMutation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MoveSessionTableBodyType }) => sessionsApi.moveTable(id, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: TABLES_KEY }),
        queryClient.invalidateQueries({ queryKey: sessionQueryKeys.root }),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['kitchen', 'queue'] }),
      ]),
  })
}

export const useCreateBillTabMutation = () => {
  const invalidate = useInvalidateSessionViews()
  return useMutation({
    mutationFn: ({ sessionId, body }: { sessionId: string; body: CreateBillTabBodyType }) =>
      sessionsApi.createTab(sessionId, body),
    onSuccess: invalidate,
  })
}

export const useRenameBillTabMutation = () => {
  const invalidate = useInvalidateSessionViews()
  return useMutation({
    mutationFn: ({ tabId, body }: { tabId: string; body: RenameBillTabBodyType }) => sessionsApi.renameTab(tabId, body),
    onSuccess: invalidate,
  })
}
