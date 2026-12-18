import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeTokenResDTO } from './realtime.dto'
import { RealtimeService } from './realtime.service'

@Controller('realtime')
export class RealtimeController {
  constructor(private readonly realtimeService: RealtimeService) {}

  @Post('token')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(RealtimeTokenResDTO)
  createToken(@ActiveUser() user: AccessTokenPayload) {
    return this.realtimeService.createStaffToken(user)
  }
}
