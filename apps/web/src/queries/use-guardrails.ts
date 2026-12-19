import { useQuery } from '@tanstack/react-query'
import guardrailsApi, { type AuditLogListParams } from '@/apis/guardrails.api'

export const guardrailsQueryKeys = {
  limits: ['settings', 'limits'] as const,
  auditRoot: ['audit-logs'] as const,
  audit: (query: AuditLogListParams) => ['audit-logs', query] as const,
}

export const useLimitsQuery = () => {
  return useQuery({
    queryKey: guardrailsQueryKeys.limits,
    queryFn: async () => (await guardrailsApi.getLimits()).limits,
    retry: false,
  })
}

export const useAuditLogsQuery = (query: AuditLogListParams) => {
  return useQuery({
    queryKey: guardrailsQueryKeys.audit(query),
    queryFn: async () => (await guardrailsApi.listAuditLogs(query)).logs,
    retry: false,
  })
}
