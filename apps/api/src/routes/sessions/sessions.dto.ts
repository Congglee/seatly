import { createZodDto } from 'nestjs-zod'
import {
  billTabSummarySchema,
  createBillTabBodySchema,
  guestOpenSessionBodySchema,
  guestOpenSessionResSchema,
  guestPaymentResultSchema,
  guestTabDetailSchema,
  guestTabEntryResSchema,
  guestTabPaymentResultSchema,
  guestTablePreviewSchema,
  guestTablePreviewWithTabsSchema,
  moveSessionTableBodySchema,
  renameBillTabBodySchema,
  sessionDetailSchema,
  staffOpenSessionBodySchema,
  staffSessionDetailSchema,
  updateSessionDisplayNameBodySchema,
} from './sessions.model'

export class GuestTablePreviewDTO extends createZodDto(guestTablePreviewSchema) {}

export class GuestTablePreviewWithTabsDTO extends createZodDto(guestTablePreviewWithTabsSchema) {}

export class GuestOpenSessionBodyDTO extends createZodDto(guestOpenSessionBodySchema) {}

export class GuestOpenSessionResDTO extends createZodDto(guestOpenSessionResSchema) {}

export class GuestPaymentResultResDTO extends createZodDto(guestPaymentResultSchema) {}

export class CreateBillTabBodyDTO extends createZodDto(createBillTabBodySchema) {}

export class RenameBillTabBodyDTO extends createZodDto(renameBillTabBodySchema) {}

export class GuestTabDetailResDTO extends createZodDto(guestTabDetailSchema) {}

export class GuestTabEntryResDTO extends createZodDto(guestTabEntryResSchema) {}

export class GuestTabPaymentResultResDTO extends createZodDto(guestTabPaymentResultSchema) {}

export class BillTabSummaryResDTO extends createZodDto(billTabSummarySchema) {}

export class StaffOpenSessionBodyDTO extends createZodDto(staffOpenSessionBodySchema) {}

export class UpdateSessionDisplayNameBodyDTO extends createZodDto(updateSessionDisplayNameBodySchema) {}

export class MoveSessionTableBodyDTO extends createZodDto(moveSessionTableBodySchema) {}

export class SessionDetailResDTO extends createZodDto(sessionDetailSchema) {}

export class StaffSessionDetailResDTO extends createZodDto(staffSessionDetailSchema) {}
