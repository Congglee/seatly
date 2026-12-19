import { createZodDto } from 'nestjs-zod'
import { auditLogListQuerySchema, auditLogListResSchema } from './audit.model'

export class AuditLogListQueryDTO extends createZodDto(auditLogListQuerySchema) {}

export class AuditLogListResDTO extends createZodDto(auditLogListResSchema) {}
