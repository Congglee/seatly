import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { GuestSessionGuard } from '../../shared/guards/guest-session.guard'
import { GuestMenuResDTO } from '../menu/menu.dto'
import { RealtimeTokenResDTO } from '../realtime/realtime.dto'
import {
  CreateBillTabBodyDTO,
  GuestTabDetailResDTO,
  GuestTabEntryResDTO,
  GuestTabPaymentResultResDTO,
  GuestTablePreviewWithTabsDTO,
} from './sessions.dto'
import { SessionsService } from './sessions.service'

@Controller('guest')
@IsPublic()
export class GuestController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get('tables/:qrToken')
  @ZodSerializerDto(GuestTablePreviewWithTabsDTO)
  getTablePreview(@Param('qrToken') qrToken: string) {
    return this.sessionsService.getGuestTablePreview(qrToken)
  }

  @Post('tables/:qrToken/tabs')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(GuestTabEntryResDTO)
  createTab(@Param('qrToken') qrToken: string, @Body() body: CreateBillTabBodyDTO) {
    return this.sessionsService.createGuestTab(qrToken, body)
  }

  @Post('tables/:qrToken/tabs/:tabId/join')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(GuestTabEntryResDTO)
  joinTab(@Param('qrToken') qrToken: string, @Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.sessionsService.joinGuestTab(qrToken, tabId)
  }
}

@Controller('guest/tabs')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestTabController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get(':tabId')
  @ZodSerializerDto(GuestTabDetailResDTO)
  getTab(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.sessionsService.getGuestTabDetail(tabId)
  }

  @Get(':tabId/payment-result')
  @ZodSerializerDto(GuestTabPaymentResultResDTO)
  getPaymentResult(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.sessionsService.getGuestPaymentResult(tabId)
  }

  @Get(':tabId/menu')
  @ZodSerializerDto(GuestMenuResDTO)
  getMenu(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.sessionsService.getGuestMenu(tabId)
  }

  @Post(':tabId/realtime-token')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(RealtimeTokenResDTO)
  getRealtimeToken(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.sessionsService.getGuestRealtimeToken(tabId)
  }
}
