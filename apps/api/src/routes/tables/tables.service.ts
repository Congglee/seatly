import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { StaffRole } from '../../shared/constants/role.constant'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { AuditService } from '../audit/audit.service'
import { LimitsService } from '../limits/limits.service'
import {
  TableHasOpenSessionException,
  TableNameExistsException,
  TableNotFoundException,
  TableStatusForbiddenException,
} from './tables.error'
import type { CreateTableBodyType, DiningTableStatus, UpdateTableBodyType } from './tables.model'
import { TablesRepository } from './tables.repo'

type TableRecord = NonNullable<Awaited<ReturnType<TablesRepository['findTableById']>>>

const DEFAULT_SESSION_WARNING_MINUTES = 90

const toTableAuditValues = (record: TableRecord) => ({
  name: record.name,
  capacity: record.capacity,
  status: record.status,
})

const hasAuditValueChange = (oldValues: Record<string, unknown>, newValues: Record<string, unknown>) =>
  JSON.stringify(oldValues) !== JSON.stringify(newValues)

@Injectable()
export class TablesService {
  constructor(
    private readonly tablesRepository: TablesRepository,
    private readonly limitsService: LimitsService,
    private readonly auditService: AuditService,
  ) {}

  async listTables(restaurantId: string) {
    const [tables, setting] = await Promise.all([
      this.tablesRepository.findTablesByRestaurant(restaurantId),
      this.tablesRepository.findRestaurantSetting(restaurantId),
    ])
    const warningMinutes = setting?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
    return { tables: tables.map((table) => this.toTable(table, warningMinutes)) }
  }

  async getTable(restaurantId: string, id: string) {
    const table = await this.tablesRepository.findTableById(restaurantId, id)

    if (!table) {
      throw TableNotFoundException
    }

    const setting = await this.tablesRepository.findRestaurantSetting(restaurantId)
    const warningMinutes = setting?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
    return this.toTable(table, warningMinutes)
  }

  async createTable(user: AccessTokenPayload, body: CreateTableBodyType) {
    const status = body.status ?? 'ACTIVE'

    if (status === 'INACTIVE' && user.role !== StaffRole.OWNER) {
      throw TableStatusForbiddenException
    }

    const name = body.name.trim()
    const qrToken = randomBytes(24).toString('base64url')

    try {
      const table = await this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
        if (status === 'ACTIVE') {
          await this.limitsService.assertCanActivateTable(tx, user.restaurantId)

          const duplicate = await this.tablesRepository.findActiveTableByNameInTransaction(tx, user.restaurantId, name)

          if (duplicate) {
            throw TableNameExistsException
          }
        }

        const createdTable = await this.tablesRepository.createTableInTransaction(tx, {
          restaurantId: user.restaurantId,
          name,
          capacity: body.capacity ?? null,
          qrToken,
          status,
        })

        await this.auditService.record(tx, {
          restaurantId: user.restaurantId,
          actorMembershipId: user.membershipId,
          actorRole: user.role,
          entityType: 'DINING_TABLE',
          entityId: createdTable.id,
          action: 'CREATE',
          newValues: toTableAuditValues(createdTable),
        })

        return createdTable
      })
      const warningMinutes = await this.getWarningMinutes(user.restaurantId)
      return this.toTable(table, warningMinutes)
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002') || isConstraintError(error, 'dining_tables_active_name')) {
        throw TableNameExistsException
      }

      throw error
    }
  }

  async updateTable(user: AccessTokenPayload, id: string, body: UpdateTableBodyType) {
    const { restaurantId, role } = user

    try {
      const table = await this.limitsService.withRestaurantLock(restaurantId, async (tx) => {
        await this.tablesRepository.lockTableInTransaction(tx, restaurantId, id)
        const existingTable = await this.tablesRepository.findTableByIdInTransaction(tx, restaurantId, id)

        if (!existingTable) {
          throw TableNotFoundException
        }

        if (body.status !== undefined && body.status !== existingTable.status && role !== StaffRole.OWNER) {
          throw TableStatusForbiddenException
        }

        const nextStatus = body.status ?? existingTable.status

        if (nextStatus === 'INACTIVE' && existingTable.status === 'ACTIVE' && existingTable.sessions.length > 0) {
          throw TableHasOpenSessionException
        }

        const nextName = body.name !== undefined ? body.name.trim() : existingTable.name

        if (nextStatus === 'ACTIVE' && (body.name !== undefined || body.status !== undefined)) {
          const duplicate = await this.tablesRepository.findActiveTableByNameInTransaction(
            tx,
            restaurantId,
            nextName,
            id,
          )

          if (duplicate) {
            throw TableNameExistsException
          }
        }

        const data: { name?: string; capacity?: number | null; status?: DiningTableStatus } = {}

        if (body.name !== undefined) data.name = nextName

        if (body.capacity !== undefined) data.capacity = body.capacity

        if (body.status !== undefined && body.status !== existingTable.status) data.status = body.status

        if (Object.keys(data).length === 0) {
          return existingTable
        }

        if (existingTable.status === 'INACTIVE' && nextStatus === 'ACTIVE') {
          await this.limitsService.assertCanActivateTable(tx, restaurantId)
        }

        const updatedTable = await this.tablesRepository.updateTableInTransaction(tx, restaurantId, id, data)

        if (!updatedTable) {
          throw TableNotFoundException
        }

        const oldValues = toTableAuditValues(existingTable)
        const newValues = toTableAuditValues(updatedTable)

        if (hasAuditValueChange(oldValues, newValues)) {
          const onlyStatusChanged = Object.keys(data).length === 1 && data.status !== undefined

          await this.auditService.record(tx, {
            restaurantId,
            actorMembershipId: user.membershipId,
            actorRole: user.role,
            entityType: 'DINING_TABLE',
            entityId: id,
            action: onlyStatusChanged ? 'STATUS_CHANGE' : 'UPDATE',
            oldValues,
            newValues,
          })
        }

        return updatedTable
      })

      const warningMinutes = await this.getWarningMinutes(restaurantId)
      return this.toTable(table, warningMinutes)
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2002') || isConstraintError(error, 'dining_tables_active_name')) {
        throw TableNameExistsException
      }

      throw error
    }
  }

  private async getWarningMinutes(restaurantId: string) {
    const setting = await this.tablesRepository.findRestaurantSetting(restaurantId)
    return setting?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
  }

  private toTable(record: TableRecord, warningMinutes: number) {
    const openSession = record.sessions[0] ?? null
    const now = new Date()
    const elapsedMinutes = openSession
      ? Math.max(0, Math.floor((now.getTime() - openSession.openedAt.getTime()) / 60_000))
      : 0

    return {
      id: record.id,
      name: record.name,
      capacity: record.capacity,
      qrToken: record.qrToken,
      status: record.status,
      currentSession: openSession
        ? {
            id: openSession.id,
            guestDisplayName: openSession.guestDisplayName,
            openedAt: openSession.openedAt.toISOString(),
            elapsedMinutes,
            isLongSession: elapsedMinutes >= warningMinutes,
            openTabCount: openSession.billTabs.length,
          }
        : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }
}
