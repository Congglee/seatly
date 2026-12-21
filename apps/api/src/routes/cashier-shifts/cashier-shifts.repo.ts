import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { PrismaService } from '../../shared/services/prisma.service'
import { MAX_VND_AMOUNT } from './cashier-shifts.model'
import { CashierShiftDomainError } from './cashier-shifts.error'
import type { StaffRoleType } from '../../shared/constants/role.constant'

const cashierShiftInclude = {
  openedByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
  closedByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
} as const satisfies Prisma.CashierShiftInclude

export type CashierShiftRecord = Prisma.CashierShiftGetPayload<{
  include: typeof cashierShiftInclude
}>

interface PaymentSummary {
  cashRevenueVnd: number
  transferRevenueVnd: number
  totalRevenueVnd: number
  paymentCount: number
}

export interface PendingSepaySummary {
  count: number
  amountVnd: number
}

const summarizePayments = async (
  db: Pick<Prisma.TransactionClient, 'payment'>,
  restaurantId: string,
  startAt: Date,
  endAt: Date,
): Promise<PaymentSummary> => {
  const [cash, transfer] = await Promise.all([
    db.payment.aggregate({
      where: {
        restaurantId,
        method: 'CASH',
        confirmedAt: {
          gte: startAt,
          lte: endAt,
        },
      },
      _sum: {
        amountReceivedVnd: true,
      },
      _count: {
        _all: true,
      },
    }),
    db.payment.aggregate({
      where: {
        restaurantId,
        method: 'VIETQR',
        confirmedAt: {
          gte: startAt,
          lte: endAt,
        },
      },
      _sum: {
        amountReceivedVnd: true,
      },
      _count: {
        _all: true,
      },
    }),
  ])

  const cashRevenueVnd = cash._sum.amountReceivedVnd ?? 0
  const transferRevenueVnd = transfer._sum.amountReceivedVnd ?? 0

  return {
    cashRevenueVnd,
    transferRevenueVnd,
    totalRevenueVnd: cashRevenueVnd + transferRevenueVnd,
    paymentCount: cash._count._all + transfer._count._all,
  }
}

@Injectable()
export class CashierShiftsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findOpenShift(restaurantId: string) {
    return this.prismaService.cashierShift.findFirst({
      where: {
        restaurantId,
        status: 'OPEN',
      },
      include: cashierShiftInclude,
    })
  }

  getPaymentsSummary(restaurantId: string, startAt: Date, endAt: Date): Promise<PaymentSummary> {
    return summarizePayments(this.prismaService, restaurantId, startAt, endAt)
  }

  async getPendingSepaySummary(restaurantId: string, startAt: Date, endAt: Date): Promise<PendingSepaySummary> {
    const pending = await this.prismaService.sepayTransaction.aggregate({
      where: {
        restaurantId,
        status: {
          in: ['WAITING_SERVICE', 'REVIEW'],
        },
        receivedAt: {
          gte: startAt,
          lte: endAt,
        },
      },
      _count: {
        _all: true,
      },
      _sum: {
        amountVnd: true,
      },
    })

    return {
      count: pending._count._all,
      amountVnd: Number(pending._sum.amountVnd ?? 0n),
    }
  }

  async openShift(params: {
    restaurantId: string
    membershipId: string
    openingCashVnd: number
  }): Promise<CashierShiftRecord> {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const lockedRestaurants = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM restaurants
          WHERE id = ${params.restaurantId}::uuid
          FOR UPDATE
        `
        const restaurant = lockedRestaurants[0]

        if (!restaurant || restaurant.status !== 'ACTIVE') {
          throw new CashierShiftDomainError('RESTAURANT_SUSPENDED')
        }

        const existing = await tx.cashierShift.findFirst({
          where: {
            restaurantId: params.restaurantId,
            status: 'OPEN',
          },
          select: {
            id: true,
          },
        })

        if (existing) {
          throw new CashierShiftDomainError('SHIFT_ALREADY_OPEN')
        }

        return tx.cashierShift.create({
          data: {
            restaurantId: params.restaurantId,
            status: 'OPEN',
            openingCashVnd: params.openingCashVnd,
            expectedCashVnd: params.openingCashVnd,
            openedAt: new Date(),
            openedByMembershipId: params.membershipId,
          },
          include: cashierShiftInclude,
        })
      })
    } catch (error) {
      if (error instanceof CashierShiftDomainError) {
        throw error
      }

      if (isConstraintError(error, 'cashier_shifts_one_open_per_restaurant') || isPrismaErrorCode(error, 'P2002')) {
        throw new CashierShiftDomainError('SHIFT_ALREADY_OPEN')
      }

      throw error
    }
  }

  async closeShift(params: {
    restaurantId: string
    membershipId: string
    role: StaffRoleType
    shiftId: string
    countedCashVnd: number
    differenceReason: string | null
  }): Promise<CashierShiftRecord> {
    return this.prismaService.$transaction(async (tx) => {
      const lockedRestaurants = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM restaurants
        WHERE id = ${params.restaurantId}::uuid
        FOR UPDATE
      `
      const restaurant = lockedRestaurants[0]

      if (!restaurant || restaurant.status !== 'ACTIVE') {
        throw new CashierShiftDomainError('RESTAURANT_SUSPENDED')
      }

      const shift = await tx.cashierShift.findFirst({
        where: {
          id: params.shiftId,
          restaurantId: params.restaurantId,
        },
        include: cashierShiftInclude,
      })

      if (!shift) {
        throw new CashierShiftDomainError('SHIFT_NOT_FOUND')
      }

      if (shift.status !== 'OPEN') {
        throw new CashierShiftDomainError('SHIFT_ALREADY_CLOSED')
      }

      if (params.role !== 'OWNER' && shift.openedByMembershipId !== params.membershipId) {
        throw new CashierShiftDomainError('SHIFT_CLOSE_FORBIDDEN')
      }

      const closedAt = new Date()
      const summary = await summarizePayments(tx, params.restaurantId, shift.openedAt, closedAt)
      const expectedCashVnd = shift.openingCashVnd + summary.cashRevenueVnd

      if (expectedCashVnd > MAX_VND_AMOUNT || summary.totalRevenueVnd > MAX_VND_AMOUNT) {
        throw new CashierShiftDomainError('SHIFT_AMOUNT_LIMIT_EXCEEDED')
      }

      const cashDifferenceVnd = params.countedCashVnd - expectedCashVnd
      const differenceReason = params.differenceReason?.trim() || null

      if (cashDifferenceVnd === 0 && differenceReason) {
        throw new CashierShiftDomainError('DIFFERENCE_REASON_NOT_ALLOWED')
      }

      if (cashDifferenceVnd !== 0 && !differenceReason) {
        throw new CashierShiftDomainError('DIFFERENCE_REASON_REQUIRED')
      }

      return tx.cashierShift.update({
        where: {
          id: shift.id,
        },
        data: {
          status: 'CLOSED',
          cashRevenueVnd: summary.cashRevenueVnd,
          transferRevenueVnd: summary.transferRevenueVnd,
          totalRevenueVnd: summary.totalRevenueVnd,
          expectedCashVnd,
          countedCashVnd: params.countedCashVnd,
          cashDifferenceVnd,
          differenceReason,
          paymentCount: summary.paymentCount,
          closedAt,
          closedByMembershipId: params.membershipId,
        },
        include: cashierShiftInclude,
      })
    })
  }

  findClosedShifts(params: {
    restaurantId: string
    membershipId: string
    role: StaffRoleType
    limit: number
  }): Promise<CashierShiftRecord[]> {
    return this.prismaService.cashierShift.findMany({
      where: {
        restaurantId: params.restaurantId,
        status: 'CLOSED',
        ...(params.role === 'OWNER' ? {} : { openedByMembershipId: params.membershipId }),
      },
      include: cashierShiftInclude,
      orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
      take: params.limit,
    })
  }

  findPaymentsInWindows(restaurantId: string, windows: Array<{ openedAt: Date; closedAt: Date }>) {
    if (windows.length === 0) {
      return Promise.resolve([])
    }

    return this.prismaService.payment.findMany({
      where: {
        restaurantId,
        OR: windows.map((window) => ({
          confirmedAt: {
            gte: window.openedAt,
            lte: window.closedAt,
          },
        })),
      },
      select: {
        confirmedAt: true,
        method: true,
        amountReceivedVnd: true,
      },
      orderBy: {
        confirmedAt: 'asc',
      },
    })
  }
}
