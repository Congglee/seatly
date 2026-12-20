import { createZodDto } from 'nestjs-zod'
import {
  guestOpenSessionBodySchema,
  guestOpenSessionResSchema,
  guestPaymentResultSchema,
  guestTablePreviewSchema,
  moveSessionTableBodySchema,
  sessionDetailSchema,
  staffOpenSessionBodySchema,
  updateSessionDisplayNameBodySchema,
} from './sessions.model'

export class GuestTablePreviewDTO extends createZodDto(guestTablePreviewSchema) {}

export class GuestOpenSessionBodyDTO extends createZodDto(guestOpenSessionBodySchema) {}

export class GuestOpenSessionResDTO extends createZodDto(guestOpenSessionResSchema) {}

export class GuestPaymentResultResDTO extends createZodDto(guestPaymentResultSchema) {}

export class StaffOpenSessionBodyDTO extends createZodDto(staffOpenSessionBodySchema) {}

export class UpdateSessionDisplayNameBodyDTO extends createZodDto(updateSessionDisplayNameBodySchema) {}

export class MoveSessionTableBodyDTO extends createZodDto(moveSessionTableBodySchema) {}

export class SessionDetailResDTO extends createZodDto(sessionDetailSchema) {}
