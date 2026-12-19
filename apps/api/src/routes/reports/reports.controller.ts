import { Controller, Get, Query } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { ReportOverviewQueryDTO, ReportOverviewResDTO } from './reports.dto'
import { ReportsService } from './reports.service'

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(ReportOverviewResDTO)
  getOverview(@ActiveUser('restaurantId') restaurantId: string, @Query() query: ReportOverviewQueryDTO) {
    return this.reportsService.getOverview(restaurantId, query)
  }
}
