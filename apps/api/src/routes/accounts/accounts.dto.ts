import { createZodDto } from 'nestjs-zod'
import {
  createStaffAccountBodySchema,
  staffAccountSchema,
  staffAccountsResSchema,
  updateStaffAccountBodySchema,
} from './accounts.model'

export class CreateStaffAccountBodyDTO extends createZodDto(createStaffAccountBodySchema) {}

export class UpdateStaffAccountBodyDTO extends createZodDto(updateStaffAccountBodySchema) {}

export class StaffAccountResDTO extends createZodDto(staffAccountSchema) {}

export class StaffAccountsResDTO extends createZodDto(staffAccountsResSchema) {}
