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
  CreateServiceRequestBodyDTO,
  GuestServiceRequestsResDTO,
  ServiceRequestResDTO,
  StaffServiceRequestResDTO,
  StaffServiceRequestsResDTO,
  StaffUpdateServiceRequestStatusBodyDTO,
} from './service-requests.dto'
import { ServiceRequestsService } from './service-requests.service'

@Controller('guest/sessions')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestServiceRequestsController {
  constructor(private readonly serviceRequestsService: ServiceRequestsService) {}

  @Post(':sessionId/service-requests')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(ServiceRequestResDTO)
  create(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Body() body: CreateServiceRequestBodyDTO) {
    return this.serviceRequestsService.createGuestRequest(sessionId, body)
  }

  @Get(':sessionId/service-requests')
  @ZodSerializerDto(GuestServiceRequestsResDTO)
  list(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.serviceRequestsService.listGuestRequests(sessionId)
  }

  @Post(':sessionId/service-requests/:requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(ServiceRequestResDTO)
  cancel(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Param('requestId', ParseUUIDPipe) requestId: string) {
    return this.serviceRequestsService.cancelGuestRequest(sessionId, requestId)
  }
}

@Controller('service-requests')
export class StaffServiceRequestsController {
  constructor(private readonly serviceRequestsService: ServiceRequestsService) {}

  @Get()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffServiceRequestsResDTO)
  list(@ActiveUser('restaurantId') restaurantId: string) {
    return this.serviceRequestsService.listStaffRequests(restaurantId)
  }

  @Patch(':id/status')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffServiceRequestResDTO)
  updateStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StaffUpdateServiceRequestStatusBodyDTO,
  ) {
    return this.serviceRequestsService.updateStaffRequestStatus(user, id, body)
  }
}
