import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { GuestSessionGuard } from '../../shared/guards/guest-session.guard'
import { GuestMenuResDTO } from '../menu/menu.dto'
import { RealtimeTokenResDTO } from '../realtime/realtime.dto'
import {
  GuestOpenSessionBodyDTO,
  GuestOpenSessionResDTO,
  GuestPaymentResultResDTO,
  GuestTablePreviewDTO,
  SessionDetailResDTO,
} from './sessions.dto'
import { SessionsService } from './sessions.service'

@Controller('guest')
@IsPublic()
export class GuestController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get('tables/:qrToken')
  @ZodSerializerDto(GuestTablePreviewDTO)
  getTablePreview(@Param('qrToken') qrToken: string) {
    return this.sessionsService.getGuestTablePreview(qrToken)
  }

  @Post('sessions')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(GuestOpenSessionResDTO)
  openOrJoinSession(@Body() body: GuestOpenSessionBodyDTO) {
    return this.sessionsService.openOrJoinGuestSession(body)
  }

  @Get('sessions/:sessionId')
  @UseGuards(GuestSessionGuard)
  @ZodSerializerDto(SessionDetailResDTO)
  getSession(@Param('sessionId') sessionId: string) {
    return this.sessionsService.getGuestSessionDetail(sessionId)
  }

  @Get('sessions/:sessionId/payment-result')
  @UseGuards(GuestSessionGuard)
  @ZodSerializerDto(GuestPaymentResultResDTO)
  getPaymentResult(@Param('sessionId') sessionId: string) {
    return this.sessionsService.getGuestPaymentResult(sessionId)
  }

  @Get('sessions/:sessionId/menu')
  @UseGuards(GuestSessionGuard)
  @ZodSerializerDto(GuestMenuResDTO)
  getMenu(@Param('sessionId') sessionId: string) {
    return this.sessionsService.getGuestMenu(sessionId)
  }

  @Post('sessions/:sessionId/realtime-token')
  @UseGuards(GuestSessionGuard)
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(RealtimeTokenResDTO)
  getRealtimeToken(@Param('sessionId') sessionId: string) {
    return this.sessionsService.getGuestRealtimeToken(sessionId)
  }
}
