import { Module } from '@nestjs/common'
import { MenuModule } from '../menu/menu.module'
import { RealtimeModule } from '../realtime/realtime.module'
import { GuestController, GuestTabController } from './guest.controller'
import { SessionsController, StaffBillTabsController } from './sessions.controller'
import { SessionsRepository } from './sessions.repo'
import { SessionsService } from './sessions.service'

@Module({
  imports: [MenuModule, RealtimeModule],
  controllers: [GuestController, GuestTabController, SessionsController, StaffBillTabsController],
  providers: [SessionsService, SessionsRepository],
})
export class SessionsModule {}
