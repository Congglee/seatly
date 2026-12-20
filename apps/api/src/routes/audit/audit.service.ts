import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import type { StaffRoleType } from '../../shared/constants/role.constant'
import { AuditRepository, type AuditLogRecord } from './audit.repo'
import type {
  AuditAction,
  AuditEntityType,
  AuditLogListQueryType,
  AuditLogListResType,
  AuditLogType,
} from './audit.model'

export interface RecordAuditLogInput {
  restaurantId: string
  actorMembershipId: string
  actorRole: StaffRoleType
  entityType: AuditEntityType
  entityId: string
  action: AuditAction
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown> | null
}

const toAuditValues = (value: Prisma.JsonValue | null): Record<string, unknown> | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  return value
}

const toAuditLog = (record: AuditLogRecord): AuditLogType => ({
  id: record.id,
  actorName: record.actorMembership.user.displayName,
  actorRole: record.actorRole,
  entityType: record.entityType,
  entityId: record.entityId,
  action: record.action,
  oldValues: toAuditValues(record.oldValues),
  newValues: toAuditValues(record.newValues),
  occurredAt: record.occurredAt.toISOString(),
})

@Injectable()
export class AuditService {
  constructor(private readonly auditRepository: AuditRepository) {}

  async record(tx: Prisma.TransactionClient, input: RecordAuditLogInput) {
    const data: Prisma.AuditLogUncheckedCreateInput = {
      restaurantId: input.restaurantId,
      actorMembershipId: input.actorMembershipId,
      actorRole: input.actorRole,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
    }

    if (input.oldValues !== undefined) {
      data.oldValues = input.oldValues as Prisma.InputJsonValue
    }

    if (input.newValues !== undefined && input.newValues !== null) {
      data.newValues = input.newValues as Prisma.InputJsonValue
    }

    return tx.auditLog.create({ data })
  }

  async list(restaurantId: string, query: AuditLogListQueryType): Promise<AuditLogListResType> {
    const logs = await this.auditRepository.findLogs(restaurantId, query)
    return { logs: logs.map((log) => toAuditLog(log)) }
  }
}
