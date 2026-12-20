import { createZodDto } from 'nestjs-zod'
import {
  createOrderBatchBodySchema,
  guestOrdersResSchema,
  kitchenQueueResSchema,
  kitchenStatsSchema,
  kitchenUpdateOrderItemStatusBodySchema,
  orderBatchSchema,
  orderItemSchema,
  staffOrdersQuerySchema,
  staffOrdersResSchema,
  staffUpdateOrderItemStatusBodySchema,
} from './orders.model'

export class CreateOrderBatchBodyDTO extends createZodDto(createOrderBatchBodySchema) {}

export class OrderBatchResDTO extends createZodDto(orderBatchSchema) {}

export class OrderItemResDTO extends createZodDto(orderItemSchema) {}

export class GuestOrdersResDTO extends createZodDto(guestOrdersResSchema) {}

export class StaffOrdersQueryDTO extends createZodDto(staffOrdersQuerySchema) {}

export class StaffOrdersResDTO extends createZodDto(staffOrdersResSchema) {}

export class StaffUpdateOrderItemStatusBodyDTO extends createZodDto(staffUpdateOrderItemStatusBodySchema) {}

export class KitchenQueueResDTO extends createZodDto(kitchenQueueResSchema) {}

export class KitchenStatsResDTO extends createZodDto(kitchenStatsSchema) {}

export class KitchenUpdateOrderItemStatusBodyDTO extends createZodDto(kitchenUpdateOrderItemStatusBodySchema) {}
