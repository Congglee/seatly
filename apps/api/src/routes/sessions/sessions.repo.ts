import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { getTabSettlement } from '../../shared/payment/settlement'
import { PrismaService } from '../../shared/services/prisma.service'
import { SessionDomainError } from './sessions.error'

const sessionDetailInclude = {
  restaurant: {
    select: {
      id: true,
      name: true,
      status: true,
      settings: {
        select: {
          sessionWarningMinutes: true,
        },
      },
    },
  },
  table: {
    select: {
      id: true,
      name: true,
      capacity: true,
    },
  },
  billTabs: {
    orderBy: {
      number: 'asc' as const,
    },
  },
} as const

const guestTableInclude = {
  restaurant: {
    select: {
      id: true,
      status: true,
    },
  },
  sessions: {
    where: { status: 'OPEN' as const },
    select: {
      id: true,
      guestDisplayName: true,
      openedAt: true,
      billTabs: {
        where: { status: 'OPEN' as const },
        select: {
          id: true,
          number: true,
          label: true,
          openedAt: true,
        },
        orderBy: { number: 'asc' as const },
      },
    },
    orderBy: { openedAt: 'desc' as const },
    take: 1,
  },
} as const

const tabDetailInclude = {
  session: {
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          status: true,
          settings: {
            select: {
              sessionWarningMinutes: true,
            },
          },
        },
      },
      table: {
        select: {
          id: true,
          name: true,
          capacity: true,
        },
      },
    },
  },
  payment: {
    select: {
      method: true,
      amountDueVnd: true,
      amountReceivedVnd: true,
      reconciliation: true,
      confirmedAt: true,
    },
  },
} as const

export type SessionRecord = NonNullable<Awaited<ReturnType<SessionsRepository['findSessionById']>>>
export type BillTabDetailRecord = NonNullable<Awaited<ReturnType<SessionsRepository['findTabDetail']>>>
export type BillTabRecord = SessionRecord['billTabs'][number]

const generatePaymentReference = () => `SL${randomBytes(6).toString('hex').toUpperCase()}`

@Injectable()
export class SessionsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  getSettlementState(tabId: string) {
    return getTabSettlement(this.prismaService, tabId)
  }

  findSessionById(restaurantId: string | null, id: string) {
    return this.prismaService.session.findFirst({
      where: {
        id,
        ...(restaurantId ? { restaurantId } : {}),
      },
      include: sessionDetailInclude,
    })
  }

  findTabDetail(restaurantId: string | null, tabId: string) {
    return this.prismaService.billTab.findFirst({
      where: {
        id: tabId,
        ...(restaurantId ? { restaurantId } : {}),
      },
      include: tabDetailInclude,
    })
  }

  findTabPaymentResult(tabId: string) {
    return this.prismaService.billTab.findUnique({
      where: {
        id: tabId,
      },
      include: tabDetailInclude,
    })
  }

  findTableByQrToken(qrToken: string) {
    return this.prismaService.diningTable.findUnique({
      where: { qrToken },
      include: guestTableInclude,
    })
  }

  async countUnpaidItems(tabId: string) {
    const result = await this.prismaService.orderItem.aggregate({
      where: {
        tabId,
        status: {
          notIn: ['CANCELLED', 'REJECTED'],
        },
      },
      _sum: {
        quantity: true,
      },
    })

    return result._sum.quantity ?? 0
  }

  async createGuestTab(params: { qrToken: string; label: string | null }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const table = await tx.diningTable.findUnique({
          where: { qrToken: params.qrToken },
          select: { id: true },
        })

        if (!table) {
          throw new SessionDomainError('INVALID_QR')
        }

        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${table.id}::uuid FOR UPDATE`

        const lockedTable = await tx.diningTable.findUnique({
          where: { id: table.id },
          select: {
            id: true,
            name: true,
            restaurantId: true,
            status: true,
            restaurant: {
              select: {
                status: true,
              },
            },
          },
        })

        if (!lockedTable) {
          throw new SessionDomainError('INVALID_QR')
        }

        if (lockedTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        if (lockedTable.restaurant.status !== 'ACTIVE') {
          throw new SessionDomainError('RESTAURANT_SUSPENDED')
        }

        let session = await tx.session.findFirst({
          where: {
            tableId: lockedTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (!session) {
          session = await tx.session.create({
            data: {
              restaurantId: lockedTable.restaurantId,
              tableId: lockedTable.id,
              status: 'OPEN',
              guestDisplayName: lockedTable.name.slice(0, 50),
              openedByType: 'GUEST',
              openedByMembershipId: null,
            },
            select: { id: true },
          })
        } else {
          await tx.$queryRaw`SELECT id FROM sessions WHERE id = ${session.id}::uuid FOR UPDATE`
        }

        const latestTab = await tx.billTab.findFirst({
          where: { sessionId: session.id },
          orderBy: { number: 'desc' },
          select: { number: true },
        })
        const number = (latestTab?.number ?? 0) + 1
        const label = params.label?.trim() || `Nhóm ${number}`
        const paymentReference = await this.createUniquePaymentReference(tx)

        const tab = await tx.billTab.create({
          data: {
            restaurantId: lockedTable.restaurantId,
            sessionId: session.id,
            number,
            label,
            paymentReference,
            status: 'OPEN',
            openedByType: 'GUEST',
            openedByMembershipId: null,
          },
          select: { id: true, sessionId: true },
        })

        return { sessionId: tab.sessionId, tabId: tab.id }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        throw new SessionDomainError('SESSION_ALREADY_OPEN')
      }

      throw error
    }
  }

  async joinGuestTab(params: { qrToken: string; tabId: string }) {
    const table = await this.prismaService.diningTable.findUnique({
      where: { qrToken: params.qrToken },
      select: {
        id: true,
        status: true,
        restaurant: {
          select: {
            status: true,
          },
        },
        sessions: {
          where: { status: 'OPEN' },
          select: {
            id: true,
            billTabs: {
              where: { id: params.tabId },
              select: {
                id: true,
                status: true,
              },
            },
          },
          orderBy: { openedAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!table) {
      throw new SessionDomainError('INVALID_QR')
    }

    if (table.status !== 'ACTIVE') {
      throw new SessionDomainError('TABLE_INACTIVE')
    }

    if (table.restaurant.status !== 'ACTIVE') {
      throw new SessionDomainError('RESTAURANT_SUSPENDED')
    }

    const openSession = table.sessions[0] ?? null

    if (!openSession) {
      throw new SessionDomainError('TAB_NOT_FOUND')
    }

    const tab = openSession.billTabs[0] ?? null

    if (!tab) {
      throw new SessionDomainError('TAB_NOT_FOUND')
    }

    if (tab.status !== 'OPEN') {
      throw new SessionDomainError('TAB_CLOSED')
    }

    return { sessionId: openSession.id, tabId: tab.id }
  }

  async createStaffSession(params: {
    restaurantId: string
    tableId: string
    guestDisplayName: string | null
    openedByType: 'OWNER' | 'EMPLOYEE'
    openedByMembershipId: string
  }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const table = await tx.diningTable.findFirst({
          where: {
            id: params.tableId,
            restaurantId: params.restaurantId,
          },
          select: { id: true },
        })

        if (!table) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${table.id}::uuid FOR UPDATE`

        const lockedTable = await tx.diningTable.findFirst({
          where: {
            id: params.tableId,
            restaurantId: params.restaurantId,
          },
          select: {
            id: true,
            name: true,
            status: true,
          },
        })

        if (!lockedTable) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        if (lockedTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        const openSession = await tx.session.findFirst({
          where: {
            tableId: lockedTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (openSession) {
          throw new SessionDomainError('SESSION_ALREADY_OPEN')
        }

        const session = await tx.session.create({
          data: {
            restaurantId: params.restaurantId,
            tableId: lockedTable.id,
            status: 'OPEN',
            guestDisplayName: params.guestDisplayName?.trim() || lockedTable.name.slice(0, 50),
            openedByType: params.openedByType,
            openedByMembershipId: params.openedByMembershipId,
          },
          select: { id: true },
        })

        const paymentReference = await this.createUniquePaymentReference(tx)

        await tx.billTab.create({
          data: {
            restaurantId: params.restaurantId,
            sessionId: session.id,
            number: 1,
            label: 'Nhóm 1',
            paymentReference,
            status: 'OPEN',
            openedByType: params.openedByType,
            openedByMembershipId: params.openedByMembershipId,
          },
        })

        return { sessionId: session.id }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        throw new SessionDomainError('SESSION_ALREADY_OPEN')
      }

      throw error
    }
  }

  async createStaffTab(params: {
    restaurantId: string
    sessionId: string
    label: string | null
    openedByType: 'OWNER' | 'EMPLOYEE'
    openedByMembershipId: string
  }) {
    return this.prismaService.$transaction(async (tx) => {
      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions
        WHERE id = ${params.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new SessionDomainError('SESSION_NOT_FOUND')
      }

      const session = await tx.session.findUnique({
        where: {
          id: params.sessionId,
        },
        select: {
          id: true,
          status: true,
          restaurant: {
            select: {
              status: true,
            },
          },
        },
      })

      if (!session) {
        throw new SessionDomainError('SESSION_NOT_FOUND')
      }

      if (session.restaurant.status !== 'ACTIVE') {
        throw new SessionDomainError('RESTAURANT_SUSPENDED')
      }

      if (session.status !== 'OPEN') {
        throw new SessionDomainError('SESSION_CLOSED')
      }

      const latestTab = await tx.billTab.findFirst({
        where: { sessionId: session.id },
        orderBy: { number: 'desc' },
        select: { number: true },
      })
      const number = (latestTab?.number ?? 0) + 1
      const label = params.label?.trim() || `Nhóm ${number}`
      const paymentReference = await this.createUniquePaymentReference(tx)

      const tab = await tx.billTab.create({
        data: {
          restaurantId: params.restaurantId,
          sessionId: session.id,
          number,
          label,
          paymentReference,
          status: 'OPEN',
          openedByType: params.openedByType,
          openedByMembershipId: params.openedByMembershipId,
        },
        select: { id: true, sessionId: true },
      })

      return { sessionId: tab.sessionId, tabId: tab.id }
    })
  }

  async renameStaffTab(params: { restaurantId: string; tabId: string; label: string }) {
    return this.prismaService.$transaction(async (tx) => {
      const existing = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        select: {
          id: true,
          sessionId: true,
          status: true,
        },
      })

      if (!existing) {
        throw new SessionDomainError('TAB_NOT_FOUND')
      }

      await tx.$queryRaw`
        SELECT id FROM sessions
        WHERE id = ${existing.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      const tab = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        select: {
          id: true,
          status: true,
        },
      })

      if (!tab) {
        throw new SessionDomainError('TAB_NOT_FOUND')
      }

      if (tab.status !== 'OPEN') {
        throw new SessionDomainError('TAB_CLOSED')
      }

      await tx.billTab.update({
        where: {
          id: tab.id,
        },
        data: {
          label: params.label.trim(),
        },
      })

      return { tabId: tab.id }
    })
  }

  async updateSessionDisplayName(restaurantId: string, id: string, guestDisplayName: string) {
    const result = await this.prismaService.session.updateMany({
      where: {
        id,
        restaurantId,
        status: 'OPEN',
      },
      data: { guestDisplayName },
    })

    return result.count === 1
  }

  async moveStaffSessionTable(params: {
    restaurantId: string
    sessionId: string
    toTableId: string
    movedByMembershipId: string
  }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions
          WHERE id = ${params.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
          FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new SessionDomainError('SESSION_NOT_FOUND')
        }

        const session = await tx.session.findFirst({
          where: {
            id: params.sessionId,
            restaurantId: params.restaurantId,
          },
          include: {
            table: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        })

        if (!session) {
          throw new SessionDomainError('SESSION_NOT_FOUND')
        }

        if (session.status !== 'OPEN') {
          throw new SessionDomainError('SESSION_CLOSED')
        }

        if (params.toTableId === session.tableId) {
          throw new SessionDomainError('SAME_TABLE')
        }

        await tx.$queryRaw`
          SELECT id FROM dining_tables
          WHERE restaurant_id = ${params.restaurantId}::uuid
            AND id IN (${session.tableId}::uuid, ${params.toTableId}::uuid)
          ORDER BY id
          FOR UPDATE
        `

        const targetTable = await tx.diningTable.findFirst({
          where: {
            id: params.toTableId,
            restaurantId: params.restaurantId,
          },
          select: {
            id: true,
            name: true,
            status: true,
          },
        })

        if (!targetTable) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        if (targetTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        const occupiedSession = await tx.session.findFirst({
          where: {
            tableId: targetTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (occupiedSession) {
          throw new SessionDomainError('TABLE_OCCUPIED')
        }

        const movedAt = new Date()
        const previousTable = session.table
        const shouldRenameToTable = session.guestDisplayName === previousTable.name
        const updated = await tx.session.updateMany({
          where: {
            id: session.id,
            restaurantId: params.restaurantId,
            status: 'OPEN',
          },
          data: {
            tableId: targetTable.id,
            ...(shouldRenameToTable ? { guestDisplayName: targetTable.name.slice(0, 50) } : {}),
          },
        })

        if (updated.count !== 1) {
          throw new SessionDomainError('SESSION_CLOSED')
        }

        await tx.sessionTableMove.create({
          data: {
            restaurantId: params.restaurantId,
            sessionId: session.id,
            fromTableId: previousTable.id,
            toTableId: targetTable.id,
            movedAt,
            movedByMembershipId: params.movedByMembershipId,
          },
        })

        return {
          sessionId: session.id,
          fromTableId: previousTable.id,
          fromTableName: previousTable.name,
          toTableId: targetTable.id,
          toTableName: targetTable.name,
          movedAt,
        }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        throw new SessionDomainError('TABLE_OCCUPIED')
      }

      throw error
    }
  }

  private async createUniquePaymentReference(tx: Prisma.TransactionClient) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generatePaymentReference()
      const existing = await tx.billTab.findUnique({
        where: {
          paymentReference: candidate,
        },
        select: { id: true },
      })

      if (!existing) {
        return candidate
      }
    }

    throw new Error('Unable to generate a unique bill tab payment reference')
  }
}
