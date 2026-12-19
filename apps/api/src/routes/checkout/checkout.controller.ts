import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { GuestSessionGuard } from '../../shared/guards/guest-session.guard'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  ConfirmPaymentBodyDTO,
  PaymentAccountResDTO,
  PaymentQrDTO,
  PaymentQrResDTO,
  SessionBillResDTO,
  SessionCloseResultDTO,
  UpdatePaymentAccountBodyDTO,
} from './checkout.dto'
import { CheckoutService } from './checkout.service'

@Controller('sessions')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get(':id/bill')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionBillResDTO)
  getBill(@ActiveUser('restaurantId') restaurantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkoutService.getBill(restaurantId, id)
  }

  @Get(':id/payment-qr')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(PaymentQrResDTO)
  getPaymentQr(@ActiveUser('restaurantId') restaurantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkoutService.getStaffPaymentQr(restaurantId, id)
  }

  @Post(':id/payment-qr')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(PaymentQrResDTO)
  ensurePaymentQr(@ActiveUser('restaurantId') restaurantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkoutService.ensureStaffPaymentQr(restaurantId, id)
  }

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionCloseResultDTO)
  confirmPayment(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ConfirmPaymentBodyDTO,
  ) {
    return this.checkoutService.confirmPayment(user, id, body)
  }

  @Post(':id/abandon')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionCloseResultDTO)
  abandonSession(@ActiveUser() user: AccessTokenPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkoutService.abandonSession(user, id)
  }
}

@Controller('guest/sessions')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestPaymentQrController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get(':sessionId/payment-qr')
  @ZodSerializerDto(PaymentQrResDTO)
  getActiveQr(@Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.checkoutService.getGuestPaymentQr(sessionId)
  }

  @Post(':sessionId/payment-qr/:qrId/report-transfer')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(PaymentQrDTO)
  reportTransfer(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Param('qrId', ParseUUIDPipe) qrId: string) {
    return this.checkoutService.reportGuestPaymentQrTransfer(sessionId, qrId)
  }
}

@Controller('settings/payment-account')
export class PaymentAccountController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(PaymentAccountResDTO)
  getPaymentAccount(@ActiveUser('restaurantId') restaurantId: string) {
    return this.checkoutService.getPaymentAccount(restaurantId)
  }

  @Put()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(PaymentAccountResDTO)
  updatePaymentAccount(@ActiveUser('restaurantId') restaurantId: string, @Body() body: UpdatePaymentAccountBodyDTO) {
    return this.checkoutService.updatePaymentAccount(restaurantId, body)
  }
}
