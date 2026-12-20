import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { LimitsModule } from '../limits/limits.module'
import { AccountsController } from './accounts.controller'
import { AccountsRepository } from './accounts.repo'
import { AccountsService } from './accounts.service'

@Module({
  imports: [AuditModule, LimitsModule],
  controllers: [AccountsController],
  providers: [AccountsService, AccountsRepository],
})
export class AccountsModule {}
