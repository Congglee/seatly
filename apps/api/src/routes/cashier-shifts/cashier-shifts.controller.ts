import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  CashierShiftDTO,
  CloseCashierShiftBodyDTO,
  CurrentCashierShiftResDTO,
  ListCashierShiftsQueryDTO,
  ListCashierShiftsResDTO,
  OpenCashierShiftBodyDTO,
} from './cashier-shifts.dto'
import { CashierShiftsService } from './cashier-shifts.service'

@Controller('cashier-shifts')
export class CashierShiftsController {
  constructor(private readonly cashierShiftsService: CashierShiftsService) {}

  @Get('current')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(CurrentCashierShiftResDTO)
  getCurrentShift(@ActiveUser() user: AccessTokenPayload) {
    return this.cashierShiftsService.getCurrentShift(user)
  }

  @Post('open')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(CashierShiftDTO)
  openShift(@ActiveUser() user: AccessTokenPayload, @Body() body: OpenCashierShiftBodyDTO) {
    return this.cashierShiftsService.openShift(user, body)
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(CashierShiftDTO)
  closeShift(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CloseCashierShiftBodyDTO,
  ) {
    return this.cashierShiftsService.closeShift(user, id, body)
  }

  @Get()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(ListCashierShiftsResDTO)
  listShifts(@ActiveUser() user: AccessTokenPayload, @Query() query: ListCashierShiftsQueryDTO) {
    return this.cashierShiftsService.listShifts(user, query)
  }
}
