import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { LimitsModule } from '../limits/limits.module'
import { MenuController } from './menu.controller'
import { MenuRepository } from './menu.repo'
import { MenuService } from './menu.service'

@Module({
  imports: [AuditModule, LimitsModule],
  controllers: [MenuController],
  providers: [MenuService, MenuRepository],
  exports: [MenuService],
})
export class MenuModule {}
