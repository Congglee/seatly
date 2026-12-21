import { Injectable } from '@nestjs/common'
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
  CashierShiftType,
  CloseCashierShiftBodyType,
  CurrentCashierShiftResType,
  ListCashierShiftsQueryType,
  ListCashierShiftsResType,
  OpenCashierShiftBodyType,
} from './cashier-shifts.model'
import { CashierShiftsRepository, type CashierShiftRecord } from './cashier-shifts.repo'

const toCashierShift = (record: CashierShiftRecord, user: AccessTokenPayload): CashierShiftType => ({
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
        ...toCashierShift(shift, user),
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

    return {
      shifts: shifts.map((shift) => toCashierShift(shift, user)),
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
