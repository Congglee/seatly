import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { GuestSessionGuard } from '../../shared/guards/guest-session.guard'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  BillTabBillResDTO,
  BillTabCloseResultDTO,
  BillTabPaymentQrDTO,
  BillTabPaymentQrResDTO,
  ConfirmPaymentBodyDTO,
  PaymentAccountResDTO,
  UpdatePaymentAccountBodyDTO,
} from './checkout.dto'
import { CheckoutService } from './checkout.service'

@Controller('tabs')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get(':tabId/bill')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabBillResDTO)
  getTabBill(@ActiveUser('restaurantId') restaurantId: string, @Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.checkoutService.getTabBill(restaurantId, tabId)
  }

  @Get(':tabId/payment-qr')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabPaymentQrResDTO)
  getPaymentQr(@ActiveUser('restaurantId') restaurantId: string, @Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.checkoutService.getStaffPaymentQr(restaurantId, tabId)
  }

  @Post(':tabId/payment-qr')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabPaymentQrResDTO)
  ensurePaymentQr(@ActiveUser('restaurantId') restaurantId: string, @Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.checkoutService.ensureStaffPaymentQr(restaurantId, tabId)
  }

  @Post(':tabId/payment')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabCloseResultDTO)
  confirmPayment(
    @ActiveUser() user: AccessTokenPayload,
    @Param('tabId', ParseUUIDPipe) tabId: string,
    @Body() body: ConfirmPaymentBodyDTO,
  ) {
    return this.checkoutService.confirmPayment(user, tabId, body)
  }

  @Post(':tabId/abandon')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(BillTabCloseResultDTO)
  abandonTab(@ActiveUser() user: AccessTokenPayload, @Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.checkoutService.abandonTab(user, tabId)
  }
}

@Controller('guest/tabs')
@IsPublic()
@UseGuards(GuestSessionGuard)
export class GuestPaymentQrController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get(':tabId/payment-qr')
  @ZodSerializerDto(BillTabPaymentQrResDTO)
  getActiveQr(@Param('tabId', ParseUUIDPipe) tabId: string) {
    return this.checkoutService.getGuestPaymentQr(tabId)
  }

  @Post(':tabId/payment-qr/:qrId/report-transfer')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(BillTabPaymentQrDTO)
  reportTransfer(@Param('tabId', ParseUUIDPipe) tabId: string, @Param('qrId', ParseUUIDPipe) qrId: string) {
    return this.checkoutService.reportGuestPaymentQrTransfer(tabId, qrId)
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
