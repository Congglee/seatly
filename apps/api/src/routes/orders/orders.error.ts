import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common'

export const MenuItemUnavailableException = new ConflictException('Error.MenuItemUnavailable')
export const MenuOptionUnavailableException = new UnprocessableEntityException('Error.MenuOptionUnavailable')
export const OrderItemNotFoundException = new NotFoundException('Error.OrderItemNotFound')
export const OrderItemStatusConflictException = new ConflictException('Error.OrderItemStatusConflict')
export const OrderItemReasonRequiredException = new UnprocessableEntityException('Error.OrderItemReasonRequired')
export const OrderAmountLimitExceededException = new UnprocessableEntityException('Error.OrderAmountLimitExceeded')
export const OrderingPausedException = new ConflictException('Error.OrderingPaused')
export const OrderTabNotFoundException = new NotFoundException('Error.BillTabNotFound')
export const OrderTabClosedException = new ConflictException('Error.BillTabClosed')
export const OrderSameTabException = new ConflictException('Error.SameBillTab')
export const OrderItemNotMovableException = new ConflictException('Error.OrderItemNotMovable')

export type OrderDomainErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'RESTAURANT_SUSPENDED'
  | 'ITEM_UNAVAILABLE'
  | 'OPTION_UNAVAILABLE'
  | 'ITEM_NOT_FOUND'
  | 'ITEM_STATUS_CONFLICT'
  | 'REASON_REQUIRED'
  | 'AMOUNT_LIMIT_EXCEEDED'
  | 'ORDERING_PAUSED'
  | 'TAB_NOT_FOUND'
  | 'TAB_CLOSED'
  | 'SAME_TAB'
  | 'ITEM_NOT_MOVABLE'

export class OrderDomainError extends Error {
  constructor(public readonly code: OrderDomainErrorCode) {
    super(code)
  }
}
