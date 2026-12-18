import type { HealthResponse } from '@seatly/shared'
import { Controller, Get } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { IsPublic } from './shared/decorators/auth.decorator'
import { HealthResponseDto } from './health.dto'

@Controller()
export class AppController {
  @Get('health')
  @IsPublic()
  @ZodSerializerDto(HealthResponseDto)
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'seatly-api',
      timestamp: new Date().toISOString(),
    }
  }
}
