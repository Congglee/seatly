import { Module } from '@nestjs/common'
import { RealtimeController } from './realtime.controller'
import { RealtimeGateway } from './realtime.gateway'
import { RealtimeService } from './realtime.service'

@Module({
  controllers: [RealtimeController],
  providers: [RealtimeService, RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
