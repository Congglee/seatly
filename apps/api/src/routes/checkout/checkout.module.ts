import { Module } from '@nestjs/common'
import { RealtimeModule } from '../realtime/realtime.module'
import { CheckoutController } from './checkout.controller'
import { CheckoutRepository } from './checkout.repo'
import { CheckoutService } from './checkout.service'

@Module({
  imports: [RealtimeModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, CheckoutRepository],
})
export class CheckoutModule {}
