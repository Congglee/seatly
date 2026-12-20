import { Module } from '@nestjs/common'
import { RealtimeModule } from '../realtime/realtime.module'
import { PaymentReviewController, SepayWebhookController } from './sepay.controller'
import { SepayRepository } from './sepay.repository'
import { SepayService } from './sepay.service'

@Module({
  imports: [RealtimeModule],
  controllers: [SepayWebhookController, PaymentReviewController],
  providers: [SepayService, SepayRepository],
})
export class SepayModule {}
