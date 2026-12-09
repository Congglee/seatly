import { healthResponseSchema } from '@seatly/shared'
import { createZodDto } from 'nestjs-zod'

export class HealthResponseDto extends createZodDto(healthResponseSchema) {}
