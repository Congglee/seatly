import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { StaffRole, type StaffRoleType } from '../../shared/constants/role.constant'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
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

@Injectable()
export class TablesService {
  constructor(private readonly tablesRepository: TablesRepository) {}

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

  async createTable(restaurantId: string, body: CreateTableBodyType, role: StaffRoleType) {
    const status = body.status ?? 'ACTIVE'

    if (status === 'INACTIVE' && role !== StaffRole.OWNER) {
      throw TableStatusForbiddenException
    }

    const name = body.name.trim()

    if (status === 'ACTIVE') {
      const duplicate = await this.tablesRepository.findActiveTableByName(restaurantId, name)

      if (duplicate) {
        throw TableNameExistsException
      }
    }

    const qrToken = randomBytes(24).toString('base64url')

    try {
      const table = await this.tablesRepository.createTable({
        restaurantId,
        name,
        capacity: body.capacity ?? null,
        qrToken,
        status,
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

  async updateTable(restaurantId: string, id: string, body: UpdateTableBodyType, role: StaffRoleType) {
    try {
      const table = await this.tablesRepository.withLockedTable(restaurantId, id, async (tx) => {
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

        const updatedTable = await this.tablesRepository.updateTableInTransaction(tx, restaurantId, id, data)

        if (!updatedTable) {
          throw TableNotFoundException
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
          }
        : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }
}
