import { createZodDto } from 'nestjs-zod'
import {
  guestOpenSessionBodySchema,
  guestTablePreviewSchema,
  sessionDetailSchema,
  staffOpenSessionBodySchema,
  updateSessionDisplayNameBodySchema,
} from './sessions.model'

export class GuestTablePreviewDTO extends createZodDto(guestTablePreviewSchema) {}

export class GuestOpenSessionBodyDTO extends createZodDto(guestOpenSessionBodySchema) {}

export class StaffOpenSessionBodyDTO extends createZodDto(staffOpenSessionBodySchema) {}

export class UpdateSessionDisplayNameBodyDTO extends createZodDto(updateSessionDisplayNameBodySchema) {}

export class SessionDetailResDTO extends createZodDto(sessionDetailSchema) {}
