import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  CreateStaffAccountBodyDTO,
  StaffAccountResDTO,
  StaffAccountsResDTO,
  UpdateStaffAccountBodyDTO,
} from './accounts.dto'
import { AccountsService } from './accounts.service'

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(StaffAccountsResDTO)
  listAccounts(@ActiveUser('restaurantId') restaurantId: string) {
    return this.accountsService.listAccounts(restaurantId)
  }

  @Post()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(StaffAccountResDTO)
  createAccount(@ActiveUser() user: AccessTokenPayload, @Body() body: CreateStaffAccountBodyDTO) {
    return this.accountsService.createAccount(user, body)
  }

  @Patch(':id')
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(StaffAccountResDTO)
  updateAccount(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateStaffAccountBodyDTO,
  ) {
    return this.accountsService.updateAccount(user, id, body)
  }
}
