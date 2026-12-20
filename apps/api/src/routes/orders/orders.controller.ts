import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { GuestSessionGuard } from '../../shared/guards/guest-session.guard'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  CreateOrderBatchBodyDTO,
  GuestOrdersResDTO,
  KitchenQueueResDTO,
  KitchenStatsResDTO,
  KitchenUpdateOrderItemStatusBodyDTO,
  OrderBatchResDTO,
  OrderItemResDTO,
  StaffOrdersQueryDTO,
  StaffOrdersResDTO,
  StaffUpdateOrderItemStatusBodyDTO,
} from './orders.dto'
import { OrdersService } from './orders.service'

@Controller('guest/sessions')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post(':sessionId/orders')
  @ZodSerializerDto(OrderBatchResDTO)
  createBatch(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Body() body: CreateOrderBatchBodyDTO) {
    return this.ordersService.createGuestOrderBatch(sessionId, body)
  }

  @Get(':sessionId/orders')
  @ZodSerializerDto(GuestOrdersResDTO)
  listOrders(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.ordersService.listGuestOrders(sessionId)
  }

  @Post(':sessionId/order-items/:itemId/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(OrderItemResDTO)
  cancelItem(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.ordersService.cancelGuestOrderItem(sessionId, itemId)
  }
}

@Controller('orders')
export class StaffOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffOrdersResDTO)
  listOrders(@ActiveUser('restaurantId') restaurantId: string, @Query() query: StaffOrdersQueryDTO) {
    return this.ordersService.listStaffOrders(restaurantId, query)
  }

  @Patch('items/:id/status')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(OrderItemResDTO)
  updateItemStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StaffUpdateOrderItemStatusBodyDTO,
  ) {
    return this.ordersService.updateStaffItemStatus(user, id, body)
  }
}

@Controller('kitchen')
export class KitchenOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('queue')
  @Roles(StaffRole.OWNER, StaffRole.KITCHEN)
  @ZodSerializerDto(KitchenQueueResDTO)
  getQueue(@ActiveUser('restaurantId') restaurantId: string) {
    return this.ordersService.getKitchenQueue(restaurantId)
  }

  @Get('stats')
  @Roles(StaffRole.OWNER, StaffRole.KITCHEN)
  @ZodSerializerDto(KitchenStatsResDTO)
  getStats(@ActiveUser('restaurantId') restaurantId: string) {
    return this.ordersService.getKitchenStats(restaurantId)
  }

  @Patch('items/:id/status')
  @Roles(StaffRole.OWNER, StaffRole.KITCHEN)
  @ZodSerializerDto(OrderItemResDTO)
  updateItemStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: KitchenUpdateOrderItemStatusBodyDTO,
  ) {
    return this.ordersService.updateKitchenItemStatus(user, id, body)
  }
}
