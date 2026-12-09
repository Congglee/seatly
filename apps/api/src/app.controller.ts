import type { HealthResponse } from '@seatly/shared'
import { Controller, Get } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { HealthResponseDto } from './health.dto'

@Controller()
export class AppController {
  @Get('health')
  @ZodSerializerDto(HealthResponseDto)
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'seatly-api',
      timestamp: new Date().toISOString(),
    }
  }
}
