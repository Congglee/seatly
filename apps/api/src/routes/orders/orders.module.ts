import { Module } from '@nestjs/common'
import { RealtimeModule } from '../realtime/realtime.module'
import { GuestOrdersController, KitchenOrdersController, StaffOrdersController } from './orders.controller'
import { OrdersRepository } from './orders.repo'
import { OrdersService } from './orders.service'

@Module({
  imports: [RealtimeModule],
  controllers: [GuestOrdersController, StaffOrdersController, KitchenOrdersController],
  providers: [OrdersService, OrdersRepository],
})
export class OrdersModule {}
