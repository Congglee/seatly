import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  BillTabSummaryResDTO,
  CreateBillTabBodyDTO,
  MoveSessionTableBodyDTO,
  RenameBillTabBodyDTO,
  StaffOpenSessionBodyDTO,
  StaffSessionDetailResDTO,
  UpdateSessionDisplayNameBodyDTO,
} from './sessions.dto'
import { SessionsService } from './sessions.service'

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffSessionDetailResDTO)
  openSession(@ActiveUser() user: AccessTokenPayload, @Body() body: StaffOpenSessionBodyDTO) {
    return this.sessionsService.openStaffSession(user, body)
  }

  @Get(':id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffSessionDetailResDTO)
  getSession(@ActiveUser('restaurantId') restaurantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessionsService.getStaffSessionDetail(restaurantId, id)
  }

  @Patch(':id/display-name')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffSessionDetailResDTO)
  updateDisplayName(
    @ActiveUser('restaurantId') restaurantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateSessionDisplayNameBodyDTO,
  ) {
    return this.sessionsService.updateStaffSessionDisplayName(restaurantId, id, body)
  }

  @Patch(':id/table')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffSessionDetailResDTO)
  moveTable(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveSessionTableBodyDTO,
  ) {
    return this.sessionsService.moveStaffSessionTable(user, id, body)
  }

  @Post(':id/tabs')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabSummaryResDTO)
  createTab(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateBillTabBodyDTO,
  ) {
    return this.sessionsService.createStaffTab(user, id, body)
  }
}

@Controller('tabs')
export class StaffBillTabsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Patch(':tabId')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabSummaryResDTO)
  renameTab(
    @ActiveUser() user: AccessTokenPayload,
    @Param('tabId', ParseUUIDPipe) tabId: string,
    @Body() body: RenameBillTabBodyDTO,
  ) {
    return this.sessionsService.renameStaffTab(user, tabId, body)
  }
}
