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
  GuestTabOrdersResDTO,
  KitchenStatsResDTO,
  KitchenTabQueueResDTO,
  KitchenUpdateOrderItemStatusBodyDTO,
  MoveOrderItemsBodyDTO,
  MoveOrderItemsResDTO,
  StaffOrdersQueryDTO,
  StaffTabOrdersResDTO,
  StaffUpdateOrderItemStatusBodyDTO,
  TabOrderBatchResDTO,
  TabOrderItemResDTO,
} from './orders.dto'
import { OrdersService } from './orders.service'

@Controller('guest/tabs')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post(':tabId/orders')
  @ZodSerializerDto(TabOrderBatchResDTO)
  createBatch(@Param('tabId', ParseUUIDPipe) tabId: string, @Body() body: CreateOrderBatchBodyDTO) {
    return this.ordersService.createGuestOrderBatch(tabId, body)
  }

  @Get(':tabId/orders')
  @ZodSerializerDto(GuestTabOrdersResDTO)
  listOrders(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.ordersService.listGuestOrders(tabId)
  }

  @Post(':tabId/order-items/:itemId/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(TabOrderItemResDTO)
  cancelItem(@Param('tabId', ParseUUIDPipe) tabId: string, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.ordersService.cancelGuestOrderItem(tabId, itemId)
  }
}

@Controller('orders')
export class StaffOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffTabOrdersResDTO)
  listOrders(@ActiveUser('restaurantId') restaurantId: string, @Query() query: StaffOrdersQueryDTO) {
    return this.ordersService.listStaffOrders(restaurantId, query)
  }

  @Patch('items/:id/status')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(TabOrderItemResDTO)
  updateItemStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StaffUpdateOrderItemStatusBodyDTO,
  ) {
    return this.ordersService.updateStaffItemStatus(user, id, body)
  }
}

@Controller('tabs')
export class StaffTabItemsController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post(':tabId/items/move')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(MoveOrderItemsResDTO)
  moveItems(
    @ActiveUser() user: AccessTokenPayload,
    @Param('tabId', ParseUUIDPipe) tabId: string,
    @Body() body: MoveOrderItemsBodyDTO,
  ) {
    return this.ordersService.moveStaffItems(user, tabId, body)
  }
}

@Controller('kitchen')
export class KitchenOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('queue')
  @Roles(StaffRole.OWNER, StaffRole.KITCHEN)
  @ZodSerializerDto(KitchenTabQueueResDTO)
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
  @ZodSerializerDto(TabOrderItemResDTO)
  updateItemStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: KitchenUpdateOrderItemStatusBodyDTO,
  ) {
    return this.ordersService.updateKitchenItemStatus(user, id, body)
  }
}
