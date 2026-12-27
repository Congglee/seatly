import { createZodDto } from 'nestjs-zod'
import {
  createServiceRequestBodySchema,
  guestServiceRequestsResSchema,
  guestTabServiceRequestsResSchema,
  serviceRequestSchema,
  staffServiceRequestSchema,
  staffServiceRequestsResSchema,
  staffUpdateServiceRequestStatusBodySchema,
} from './service-requests.model'

export class CreateServiceRequestBodyDTO extends createZodDto(createServiceRequestBodySchema) {}

export class ServiceRequestResDTO extends createZodDto(serviceRequestSchema) {}

export class GuestServiceRequestsResDTO extends createZodDto(guestServiceRequestsResSchema) {}

export class GuestTabServiceRequestsResDTO extends createZodDto(guestTabServiceRequestsResSchema) {}

export class StaffServiceRequestResDTO extends createZodDto(staffServiceRequestSchema) {}

export class StaffServiceRequestsResDTO extends createZodDto(staffServiceRequestsResSchema) {}

export class StaffUpdateServiceRequestStatusBodyDTO extends createZodDto(staffUpdateServiceRequestStatusBodySchema) {}
