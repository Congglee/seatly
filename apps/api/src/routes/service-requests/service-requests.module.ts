import { Module } from '@nestjs/common'
import { RealtimeModule } from '../realtime/realtime.module'
import { GuestServiceRequestsController, StaffServiceRequestsController } from './service-requests.controller'
import { ServiceRequestsRepository } from './service-requests.repo'
import { ServiceRequestsService } from './service-requests.service'

@Module({
  imports: [RealtimeModule],
  controllers: [GuestServiceRequestsController, StaffServiceRequestsController],
  providers: [ServiceRequestsService, ServiceRequestsRepository],
})
export class ServiceRequestsModule {}
