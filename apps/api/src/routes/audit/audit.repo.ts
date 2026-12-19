import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { PrismaService } from '../../shared/services/prisma.service'
import type { AuditLogListQueryType } from './audit.model'

const auditLogInclude = {
  actorMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
} as const satisfies Prisma.AuditLogInclude

export type AuditLogRecord = Prisma.AuditLogGetPayload<{
  include: typeof auditLogInclude
}>

@Injectable()
export class AuditRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findLogs(restaurantId: string, query: AuditLogListQueryType) {
    return this.prismaService.auditLog.findMany({
      where: {
        restaurantId,
        ...(query.entityType ? { entityType: query.entityType } : {}),
        ...(query.entityId ? { entityId: query.entityId } : {}),
      },
      include: auditLogInclude,
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: query.limit,
    })
  }
}
