import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { CreateTableBodyDTO, StaffTableResDTO, TablesResDTO, UpdateTableBodyDTO } from './tables.dto'
import { TablesService } from './tables.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'

@Controller('tables')
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Get()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(TablesResDTO)
  listTables(@ActiveUser('restaurantId') restaurantId: string) {
    return this.tablesService.listTables(restaurantId)
  }

  @Get(':id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffTableResDTO)
  getTable(@ActiveUser('restaurantId') restaurantId: string, @Param('id') id: string) {
    return this.tablesService.getTable(restaurantId, id)
  }

  @Post()
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffTableResDTO)
  createTable(@ActiveUser() user: AccessTokenPayload, @Body() body: CreateTableBodyDTO) {
    return this.tablesService.createTable(user.restaurantId, body, user.role)
  }

  @Patch(':id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(StaffTableResDTO)
  updateTable(@ActiveUser() user: AccessTokenPayload, @Param('id') id: string, @Body() body: UpdateTableBodyDTO) {
    return this.tablesService.updateTable(user.restaurantId, id, body, user.role)
  }
}
