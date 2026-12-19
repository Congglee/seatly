import { Module } from '@nestjs/common'
import { RealtimeModule } from '../realtime/realtime.module'
import { CheckoutController, GuestPaymentQrController, PaymentAccountController } from './checkout.controller'
import { CheckoutRepository } from './checkout.repo'
import { CheckoutService } from './checkout.service'

@Module({
  imports: [RealtimeModule],
  controllers: [CheckoutController, GuestPaymentQrController, PaymentAccountController],
  providers: [CheckoutService, CheckoutRepository],
})
export class CheckoutModule {}
