import { Injectable } from '@nestjs/common'
import { REPORT_TIME_ZONE } from '@seatly/shared'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  CashierShiftAlreadyClosedException,
  CashierShiftAlreadyOpenException,
  CashierShiftAmountLimitExceededException,
  CashierShiftCloseForbiddenException,
  CashierShiftDifferenceReasonNotAllowedException,
  CashierShiftDifferenceReasonRequiredException,
  CashierShiftDomainError,
  CashierShiftNotFoundException,
  CashierShiftRestaurantSuspendedException,
} from './cashier-shifts.error'
import type {
  CashierShiftDailyBreakdownType,
  CashierShiftHistoryItemType,
  CashierShiftType,
  CloseCashierShiftBodyType,
  CurrentCashierShiftResType,
  ListCashierShiftsQueryType,
  ListCashierShiftsResType,
  OpenCashierShiftBodyType,
} from './cashier-shifts.model'
import { CashierShiftsRepository, type CashierShiftRecord } from './cashier-shifts.repo'

const SHIFT_OVERDUE_AFTER_HOURS = 16
const SHIFT_OVERDUE_AFTER_MS = SHIFT_OVERDUE_AFTER_HOURS * 60 * 60 * 1000
const hcmDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: REPORT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const formatHcmDate = (date: Date) => {
  const parts = hcmDateFormatter.formatToParts(date)
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

const getElapsedMinutes = (startAt: Date, endAt: Date) => {
  return Math.max(0, Math.floor((endAt.getTime() - startAt.getTime()) / 60_000))
}

const isShiftOverdue = (openedAt: Date, now: Date) => {
  return formatHcmDate(openedAt) !== formatHcmDate(now) || now.getTime() - openedAt.getTime() >= SHIFT_OVERDUE_AFTER_MS
}

const toCashierShift = (record: CashierShiftRecord, user: AccessTokenPayload, now = new Date()): CashierShiftType => ({
  id: record.id,
  status: record.status,
  openingCashVnd: record.openingCashVnd,
  cashRevenueVnd: record.cashRevenueVnd,
  transferRevenueVnd: record.transferRevenueVnd,
  totalRevenueVnd: record.totalRevenueVnd,
  expectedCashVnd: record.expectedCashVnd,
  countedCashVnd: record.countedCashVnd,
  cashDifferenceVnd: record.cashDifferenceVnd,
  differenceReason: record.differenceReason,
  paymentCount: record.paymentCount,
  openedAt: record.openedAt.toISOString(),
  openedByName: record.openedByMembership.user.displayName,
  closedAt: record.closedAt?.toISOString() ?? null,
  closedByName: record.closedByMembership?.user.displayName ?? null,
  canClose: record.status === 'OPEN' && (user.role === 'OWNER' || record.openedByMembershipId === user.membershipId),
  elapsedMinutes: getElapsedMinutes(record.openedAt, record.closedAt ?? now),
  isOverdue: record.status === 'OPEN' && isShiftOverdue(record.openedAt, now),
})

@Injectable()
export class CashierShiftsService {
  constructor(private readonly cashierShiftsRepository: CashierShiftsRepository) {}

  async getCurrentShift(user: AccessTokenPayload): Promise<CurrentCashierShiftResType> {
    const shift = await this.cashierShiftsRepository.findOpenShift(user.restaurantId)

    if (!shift) {
      return {
        shift: null,
        pendingSepay: {
          count: 0,
          amountVnd: 0,
        },
      }
    }

    const now = new Date()
    const [summary, pendingSepay] = await Promise.all([
      this.cashierShiftsRepository.getPaymentsSummary(user.restaurantId, shift.openedAt, now),
      this.cashierShiftsRepository.getPendingSepaySummary(user.restaurantId, shift.openedAt, now),
    ])

    return {
      shift: {
        ...toCashierShift(shift, user, now),
        cashRevenueVnd: summary.cashRevenueVnd,
        transferRevenueVnd: summary.transferRevenueVnd,
        totalRevenueVnd: summary.totalRevenueVnd,
        expectedCashVnd: shift.openingCashVnd + summary.cashRevenueVnd,
        paymentCount: summary.paymentCount,
      },
      pendingSepay,
    }
  }

  async openShift(user: AccessTokenPayload, body: OpenCashierShiftBodyType): Promise<CashierShiftType> {
    try {
      const shift = await this.cashierShiftsRepository.openShift({
        restaurantId: user.restaurantId,
        membershipId: user.membershipId,
        openingCashVnd: body.openingCashVnd,
      })

      return toCashierShift(shift, user)
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async closeShift(
    user: AccessTokenPayload,
    shiftId: string,
    body: CloseCashierShiftBodyType,
  ): Promise<CashierShiftType> {
    try {
      const shift = await this.cashierShiftsRepository.closeShift({
        restaurantId: user.restaurantId,
        membershipId: user.membershipId,
        role: user.role,
        shiftId,
        countedCashVnd: body.countedCashVnd,
        differenceReason: body.differenceReason ?? null,
      })

      return toCashierShift(shift, user)
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listShifts(user: AccessTokenPayload, query: ListCashierShiftsQueryType): Promise<ListCashierShiftsResType> {
    const shifts = await this.cashierShiftsRepository.findClosedShifts({
      restaurantId: user.restaurantId,
      membershipId: user.membershipId,
      role: user.role,
      limit: query.limit,
    })
    const now = new Date()
    const multiDayShiftWindows = shifts
      .filter((shift) => shift.closedAt && formatHcmDate(shift.openedAt) !== formatHcmDate(shift.closedAt))
      .map((shift) => ({
        openedAt: shift.openedAt,
        closedAt: shift.closedAt as Date,
      }))
    const payments = await this.cashierShiftsRepository.findPaymentsInWindows(user.restaurantId, multiDayShiftWindows)

    const getDailyBreakdown = (shift: CashierShiftRecord): CashierShiftDailyBreakdownType[] => {
      if (!shift.closedAt || formatHcmDate(shift.openedAt) === formatHcmDate(shift.closedAt)) {
        return []
      }

      const days = new Map<string, CashierShiftDailyBreakdownType>()

      for (const payment of payments) {
        if (payment.confirmedAt < shift.openedAt || payment.confirmedAt > shift.closedAt) continue

        const date = formatHcmDate(payment.confirmedAt)
        const day = days.get(date) ?? {
          date,
          cashRevenueVnd: 0,
          transferRevenueVnd: 0,
          totalRevenueVnd: 0,
          paymentCount: 0,
        }

        if (payment.method === 'CASH') {
          day.cashRevenueVnd += payment.amountReceivedVnd
        } else if (payment.method === 'VIETQR') {
          day.transferRevenueVnd += payment.amountReceivedVnd
        }

        day.totalRevenueVnd += payment.amountReceivedVnd
        day.paymentCount += 1
        days.set(date, day)
      }

      return [...days.values()].sort((left, right) => left.date.localeCompare(right.date))
    }

    return {
      shifts: shifts.map((shift): CashierShiftHistoryItemType => ({
        ...toCashierShift(shift, user, now),
        dailyBreakdown: getDailyBreakdown(shift),
      })),
    }
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof CashierShiftDomainError) {
      switch (error.code) {
        case 'RESTAURANT_SUSPENDED':
          throw CashierShiftRestaurantSuspendedException
        case 'SHIFT_ALREADY_OPEN':
          throw CashierShiftAlreadyOpenException
        case 'SHIFT_NOT_FOUND':
          throw CashierShiftNotFoundException
        case 'SHIFT_ALREADY_CLOSED':
          throw CashierShiftAlreadyClosedException
        case 'SHIFT_CLOSE_FORBIDDEN':
          throw CashierShiftCloseForbiddenException
        case 'DIFFERENCE_REASON_REQUIRED':
          throw CashierShiftDifferenceReasonRequiredException
        case 'DIFFERENCE_REASON_NOT_ALLOWED':
          throw CashierShiftDifferenceReasonNotAllowedException
        case 'SHIFT_AMOUNT_LIMIT_EXCEEDED':
          throw CashierShiftAmountLimitExceededException
      }
    }

    throw error
  }
}
