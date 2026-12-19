import type { AuditEntityType, AuditLogListResType, RestaurantLimitsResType } from '@seatly/shared'
import { http } from '@/lib/http'

export interface AuditLogListParams {
  entityType?: AuditEntityType
  entityId?: string
  limit?: number
}

const guardrailsApi = {
  getLimits: () => http.get<RestaurantLimitsResType>('/api/settings/limits'),
  listAuditLogs: (query: AuditLogListParams = {}) => {
    const params = new URLSearchParams()

    if (query.entityType) params.set('entityType', query.entityType)
    if (query.entityId) params.set('entityId', query.entityId)
    if (query.limit) params.set('limit', String(query.limit))

    const suffix = params.toString() ? `?${params.toString()}` : ''
    return http.get<AuditLogListResType>(`/api/audit-logs${suffix}`)
  },
}

export default guardrailsApi
