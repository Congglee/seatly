import { Module } from '@nestjs/common'
import { MenuModule } from '../menu/menu.module'
import { RealtimeModule } from '../realtime/realtime.module'
import { GuestController } from './guest.controller'
import { SessionsController } from './sessions.controller'
import { SessionsRepository } from './sessions.repo'
import { SessionsService } from './sessions.service'

@Module({
  imports: [MenuModule, RealtimeModule],
  controllers: [GuestController, SessionsController],
  providers: [SessionsService, SessionsRepository],
})
export class SessionsModule {}
