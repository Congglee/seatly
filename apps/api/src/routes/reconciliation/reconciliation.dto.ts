import { createZodDto } from 'nestjs-zod'
import {
  reconciliationLedgerQuerySchema,
  reconciliationLedgerResSchema,
  reconciliationSummaryQuerySchema,
  reconciliationSummarySchema,
} from './reconciliation.model'

export class ReconciliationSummaryQueryDTO extends createZodDto(reconciliationSummaryQuerySchema) {}

export class ReconciliationSummaryResDTO extends createZodDto(reconciliationSummarySchema) {}

export class ReconciliationLedgerQueryDTO extends createZodDto(reconciliationLedgerQuerySchema) {}

export class ReconciliationLedgerResDTO extends createZodDto(reconciliationLedgerResSchema) {}
