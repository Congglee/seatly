import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common'
import type { RawBodyRequest } from '@nestjs/common'
import type { Request } from 'express'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  PaymentReviewListQueryDTO,
  PaymentReviewListResDTO,
  ResolvePaymentReviewBodyDTO,
  ResolvePaymentReviewResDTO,
} from './sepay.dto'
import { SepayService } from './sepay.service'

@Controller(['webhooks/sepay', 'sepay/webhook', 'payments/sepay/webhook'])
@IsPublic()
export class SepayWebhookController {
  constructor(private readonly sepayService: SepayService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  handleWebhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('authorization') authorization: string | undefined,
    @Headers('x-sepay-signature') signature: string | undefined,
    @Headers('x-sepay-timestamp') timestamp: string | undefined,
    @Body() body: unknown,
  ) {
    return this.sepayService.handleWebhook({
      authorization,
      signature,
      timestamp,
      rawBody: request.rawBody,
      body,
    })
  }
}

@Controller('payment-reviews')
export class PaymentReviewController {
  constructor(private readonly sepayService: SepayService) {}

  @Get()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(PaymentReviewListResDTO)
  listReviews(@ActiveUser() user: AccessTokenPayload, @Query() query: PaymentReviewListQueryDTO) {
    return this.sepayService.listReviews(user, query)
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(ResolvePaymentReviewResDTO)
  resolveReview(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ResolvePaymentReviewBodyDTO,
  ) {
    return this.sepayService.resolveReview(user, id, body)
  }
}
