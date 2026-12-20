import { createZodDto } from 'nestjs-zod'
import {
  cashierShiftSchema,
  closeCashierShiftBodySchema,
  currentCashierShiftResSchema,
  listCashierShiftsQuerySchema,
  listCashierShiftsResSchema,
  openCashierShiftBodySchema,
} from './cashier-shifts.model'

export class CashierShiftDTO extends createZodDto(cashierShiftSchema) {}

export class CurrentCashierShiftResDTO extends createZodDto(currentCashierShiftResSchema) {}

export class OpenCashierShiftBodyDTO extends createZodDto(openCashierShiftBodySchema) {}

export class CloseCashierShiftBodyDTO extends createZodDto(closeCashierShiftBodySchema) {}

export class ListCashierShiftsQueryDTO extends createZodDto(listCashierShiftsQuerySchema) {}

export class ListCashierShiftsResDTO extends createZodDto(listCashierShiftsResSchema) {}
