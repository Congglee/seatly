import { Controller, Get, Query } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import {
  ReconciliationLedgerQueryDTO,
  ReconciliationLedgerResDTO,
  ReconciliationSummaryQueryDTO,
  ReconciliationSummaryResDTO,
} from './reconciliation.dto'
import { ReconciliationService } from './reconciliation.service'

@Controller('reconciliation')
export class ReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  @Get('summary')
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(ReconciliationSummaryResDTO)
  getSummary(@ActiveUser('restaurantId') restaurantId: string, @Query() query: ReconciliationSummaryQueryDTO) {
    return this.reconciliationService.getSummary(restaurantId, query)
  }

  @Get('ledger')
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(ReconciliationLedgerResDTO)
  getLedger(@ActiveUser('restaurantId') restaurantId: string, @Query() query: ReconciliationLedgerQueryDTO) {
    return this.reconciliationService.getLedger(restaurantId, query)
  }
}
