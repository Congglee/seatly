import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { LimitsModule } from '../limits/limits.module'
import { TablesController } from './tables.controller'
import { TablesRepository } from './tables.repo'
import { TablesService } from './tables.service'

@Module({
  imports: [AuditModule, LimitsModule],
  controllers: [TablesController],
  providers: [TablesService, TablesRepository],
})
export class TablesModule {}
