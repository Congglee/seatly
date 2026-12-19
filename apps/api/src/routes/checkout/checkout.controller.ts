import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { ConfirmCashPaymentBodyDTO, SessionBillResDTO, SessionCloseResultDTO } from './checkout.dto'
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

  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionCloseResultDTO)
  confirmCashPayment(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ConfirmCashPaymentBodyDTO,
  ) {
    return this.checkoutService.confirmCashPayment(user, id, body)
  }

  @Post(':id/abandon')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(SessionCloseResultDTO)
  abandonSession(@ActiveUser() user: AccessTokenPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkoutService.abandonSession(user, id)
  }
}
