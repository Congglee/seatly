import { Module } from '@nestjs/common'
import { LimitsController } from './limits.controller'
import { LimitsRepository } from './limits.repo'
import { LimitsService } from './limits.service'

@Module({
  controllers: [LimitsController],
  providers: [LimitsService, LimitsRepository],
  exports: [LimitsService],
})
export class LimitsModule {}
