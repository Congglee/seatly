import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  MoveSessionTableBodyDTO,
  SessionDetailResDTO,
  StaffOpenSessionBodyDTO,
  UpdateSessionDisplayNameBodyDTO,
} from './sessions.dto'
import { SessionsService } from './sessions.service'

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionDetailResDTO)
  openSession(@ActiveUser() user: AccessTokenPayload, @Body() body: StaffOpenSessionBodyDTO) {
    return this.sessionsService.openStaffSession(user, body)
  }

  @Get(':id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionDetailResDTO)
  getSession(@ActiveUser('restaurantId') restaurantId: string, @Param('id') id: string) {
    return this.sessionsService.getStaffSessionDetail(restaurantId, id)
  }

  @Patch(':id/display-name')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionDetailResDTO)
  updateDisplayName(
    @ActiveUser('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @Body() body: UpdateSessionDisplayNameBodyDTO,
  ) {
    return this.sessionsService.updateStaffSessionDisplayName(restaurantId, id, body)
  }

  @Patch(':id/table')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionDetailResDTO)
  moveTable(@ActiveUser() user: AccessTokenPayload, @Param('id') id: string, @Body() body: MoveSessionTableBodyDTO) {
    return this.sessionsService.moveStaffSessionTable(user, id, body)
  }
}
