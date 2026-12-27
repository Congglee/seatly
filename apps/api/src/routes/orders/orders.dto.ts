import { createZodDto } from 'nestjs-zod'
import {
  createOrderBatchBodySchema,
  guestOrdersResSchema,
  guestTabOrdersResSchema,
  kitchenQueueResSchema,
  kitchenStatsSchema,
  kitchenTabQueueResSchema,
  kitchenUpdateOrderItemStatusBodySchema,
  moveOrderItemsBodySchema,
  moveOrderItemsResSchema,
  orderBatchSchema,
  orderItemSchema,
  staffOrdersQuerySchema,
  staffOrdersResSchema,
  staffTabOrdersResSchema,
  staffUpdateOrderItemStatusBodySchema,
  tabOrderBatchSchema,
  tabOrderItemSchema,
} from './orders.model'

export class CreateOrderBatchBodyDTO extends createZodDto(createOrderBatchBodySchema) {}

export class OrderBatchResDTO extends createZodDto(orderBatchSchema) {}

export class TabOrderBatchResDTO extends createZodDto(tabOrderBatchSchema) {}

export class OrderItemResDTO extends createZodDto(orderItemSchema) {}

export class TabOrderItemResDTO extends createZodDto(tabOrderItemSchema) {}

export class GuestOrdersResDTO extends createZodDto(guestOrdersResSchema) {}

export class GuestTabOrdersResDTO extends createZodDto(guestTabOrdersResSchema) {}

export class StaffOrdersQueryDTO extends createZodDto(staffOrdersQuerySchema) {}

export class StaffOrdersResDTO extends createZodDto(staffOrdersResSchema) {}

export class StaffTabOrdersResDTO extends createZodDto(staffTabOrdersResSchema) {}

export class MoveOrderItemsBodyDTO extends createZodDto(moveOrderItemsBodySchema) {}

export class MoveOrderItemsResDTO extends createZodDto(moveOrderItemsResSchema) {}

export class StaffUpdateOrderItemStatusBodyDTO extends createZodDto(staffUpdateOrderItemStatusBodySchema) {}

export class KitchenQueueResDTO extends createZodDto(kitchenQueueResSchema) {}

export class KitchenTabQueueResDTO extends createZodDto(kitchenTabQueueResSchema) {}

export class KitchenStatsResDTO extends createZodDto(kitchenStatsSchema) {}

export class KitchenUpdateOrderItemStatusBodyDTO extends createZodDto(kitchenUpdateOrderItemStatusBodySchema) {}
