import { Controller, Get, Query } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { AuditLogListQueryDTO, AuditLogListResDTO } from './audit.dto'
import { AuditService } from './audit.service'

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(AuditLogListResDTO)
  listLogs(@ActiveUser('restaurantId') restaurantId: string, @Query() query: AuditLogListQueryDTO) {
    return this.auditService.list(restaurantId, query)
  }
}
