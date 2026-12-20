import { Module } from '@nestjs/common'
import { CashierShiftsController } from './cashier-shifts.controller'
import { CashierShiftsRepository } from './cashier-shifts.repo'
import { CashierShiftsService } from './cashier-shifts.service'

@Module({
  controllers: [CashierShiftsController],
  providers: [CashierShiftsService, CashierShiftsRepository],
})
export class CashierShiftsModule {}
