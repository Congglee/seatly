import { Injectable, Logger } from '@nestjs/common'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { readSepayConfig } from '../../shared/payment/sepay-config'
import { verifySepayApiKey, verifySepaySignature } from '../../shared/payment/sepay-signature'
import type { SepayReconcileOutcome } from '../../shared/payment/settlement'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  BillChangedException,
  InvalidSepayPayloadException,
  InvalidSepaySignatureException,
  PaymentAlreadyExistsException,
  PaymentAmountLimitExceededException,
  PaymentReviewConflictException,
  PaymentReviewNotApplicableException,
  PaymentReviewNotFoundException,
  SepayDomainError,
  SepayNotConfiguredException,
} from './sepay.error'
import type {
  PaymentReviewListQueryType,
  PaymentReviewListResType,
  ResolvePaymentReviewBodyType,
  ResolvePaymentReviewResType,
} from './sepay.model'
import { extractTransferCode, isSepayTestPayload, normalizeTransferCodeField, parseSepayPayload } from './sepay-parser'
import { SepayRepository, type ResolveReviewRecord } from './sepay.repository'

@Injectable()
export class SepayService {
  private readonly logger = new Logger(SepayService.name)

  constructor(
    private readonly sepayRepository: SepayRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async handleWebhook(params: {
    authorization?: string
    signature?: string
    timestamp?: string
    rawBody?: Buffer
    body: unknown
  }) {
    const configResult = readSepayConfig()

    if (!configResult.ok) {
      throw SepayNotConfiguredException
    }

    const config = configResult.config
    const isValidSignature =
      config.webhookSecret !== null &&
      verifySepaySignature({
        rawBody: params.rawBody,
        signature: params.signature,
        timestamp: params.timestamp,
        secret: config.webhookSecret,
      })
    const isValidApiKey = config.apiKey !== null && verifySepayApiKey(params.authorization, config.apiKey)

    if (!isValidSignature && !isValidApiKey) {
      throw InvalidSepaySignatureException
    }

    if (isSepayTestPayload(params.body)) {
      return { success: true as const }
    }

    const payload = parseSepayPayload(params.body)

    if (!payload) {
      throw InvalidSepayPayloadException
    }

    if (payload.transferType === 'out') {
      return { success: true as const }
    }

    const { uniqueCode } = extractTransferCode(payload.content)
    const codeField = normalizeTransferCodeField(payload.code)
    // Legacy SePay configurations may leave `code` empty when the bank content holds an SQ code.
    const codeMatches = Boolean(uniqueCode && (codeField === null || uniqueCode === codeField))
    const result = await this.sepayRepository.handleIncomingTransaction({
      restaurantId: config.restaurantId,
      config,
      payload,
      lookupTransferCode: uniqueCode,
      codeMatches,
      crossTenantCode: false,
      receivedAt: new Date(),
    })

    if (!result.duplicate) {
      this.emitOutcome(config.restaurantId, result.outcome)
    }

    return { success: true as const }
  }

  listReviews(user: AccessTokenPayload, query: PaymentReviewListQueryType): Promise<PaymentReviewListResType> {
    return this.sepayRepository.listReviews(user.restaurantId, query)
  }

  async resolveReview(
    user: AccessTokenPayload,
    reviewId: string,
    body: ResolvePaymentReviewBodyType,
  ): Promise<ResolvePaymentReviewResType> {
    try {
      const result = await this.sepayRepository.resolveReview({
        restaurantId: user.restaurantId,
        membershipId: user.membershipId,
        reviewId,
        body: {
          ...body,
          reason: body.reason.trim(),
        },
      })

      this.emitResolvedReview(user.restaurantId, result)

      return {
        id: result.id,
        status: result.status,
        sessionId: result.sessionId,
        tabId: result.tabId,
        tabStatus: result.tabStatus,
        sessionStatus: result.sessionStatus,
        orderingPaused: result.orderingPaused,
        settlementStatus: result.settlementStatus,
        paymentId: result.paymentId,
      }
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  private emitOutcome(restaurantId: string, outcome: SepayReconcileOutcome) {
    const updatedAt = new Date().toISOString()

    if (outcome.action === 'APPLIED') {
      this.realtimeGateway.emitPaymentConfirmed({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          tabId: outcome.tabId,
          paymentId: outcome.payment.id,
          method: outcome.payment.method,
          amountDueVnd: outcome.payment.amountDueVnd,
          amountReceivedVnd: outcome.payment.amountReceivedVnd,
          reconciliation: outcome.payment.reconciliation,
          confirmedAt: outcome.payment.confirmedAt.toISOString(),
        },
      })
    }

    if (outcome.qrInvalidated && outcome.sessionId && outcome.tabId) {
      this.realtimeGateway.emitPaymentQrChanged({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          tabId: outcome.tabId,
          qrId: null,
          change: 'invalidated',
        },
      })
    }

    if (outcome.sessionId && outcome.tabId && outcome.state) {
      this.realtimeGateway.emitPaymentSettlementChanged({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          tabId: outcome.tabId,
          settlementStatus: outcome.state.settlementStatus,
          orderingPaused: outcome.state.orderingPaused,
          updatedAt,
        },
      })
    }

    if (outcome.action === 'APPLIED') {
      this.realtimeGateway.emitBillTabClosed({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          tabId: outcome.tabId,
          closeReason: 'PAYMENT_CONFIRMED',
          closedAt: outcome.closedAt.toISOString(),
        },
      })

      if (outcome.sessionClosed) {
        this.realtimeGateway.emitSessionClosed({
          restaurantId,
          payload: {
            sessionId: outcome.sessionId,
            closeReason: 'PAYMENT_CONFIRMED',
            closedAt: outcome.closedAt.toISOString(),
          },
        })
      }
    }

    if (outcome.action === 'REVIEW') {
      for (const reviewId of outcome.reviewIds) {
        this.realtimeGateway.emitPaymentReviewChanged({
          restaurantId,
          payload: {
            reviewId,
          },
        })
      }
    }
  }

  private emitResolvedReview(restaurantId: string, result: ResolveReviewRecord) {
    const updatedAt = new Date().toISOString()

    if (result.payment) {
      this.realtimeGateway.emitPaymentConfirmed({
        restaurantId,
        payload: {
          sessionId: result.payment.sessionId,
          tabId: result.payment.tabId,
          paymentId: result.payment.id,
          method: result.payment.method,
          amountDueVnd: result.payment.amountDueVnd,
          amountReceivedVnd: result.payment.amountReceivedVnd,
          reconciliation: result.payment.reconciliation,
          confirmedAt: result.payment.confirmedAt.toISOString(),
        },
      })
    }

    if (result.sessionId && result.tabId && result.settlementStatus && result.orderingPaused !== null) {
      this.realtimeGateway.emitPaymentSettlementChanged({
        restaurantId,
        payload: {
          sessionId: result.sessionId,
          tabId: result.tabId,
          settlementStatus: result.settlementStatus,
          orderingPaused: result.orderingPaused,
          updatedAt,
        },
      })
    }

    if (result.status === 'APPLIED' && result.sessionId && result.tabId && result.closedAt) {
      this.realtimeGateway.emitBillTabClosed({
        restaurantId,
        payload: {
          sessionId: result.sessionId,
          tabId: result.tabId,
          closeReason: 'PAYMENT_CONFIRMED',
          closedAt: result.closedAt.toISOString(),
        },
      })

      if (result.sessionClosed) {
        this.realtimeGateway.emitSessionClosed({
          restaurantId,
          payload: {
            sessionId: result.sessionId,
            closeReason: 'PAYMENT_CONFIRMED',
            closedAt: result.closedAt.toISOString(),
          },
        })
      }
    }

    this.realtimeGateway.emitPaymentReviewChanged({
      restaurantId,
      payload: {
        reviewId: result.id,
      },
    })
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof SepayDomainError) {
      switch (error.code) {
        case 'REVIEW_NOT_FOUND':
          throw PaymentReviewNotFoundException
        case 'REVIEW_ALREADY_RESOLVED':
          throw PaymentReviewConflictException
        case 'REVIEW_NOT_APPLICABLE':
        case 'SESSION_NOT_OPEN':
          throw PaymentReviewNotApplicableException
        case 'BILL_CHANGED':
          throw BillChangedException
        case 'PAYMENT_ALREADY_EXISTS':
          throw PaymentAlreadyExistsException
        case 'PAYMENT_AMOUNT_LIMIT_EXCEEDED':
          throw PaymentAmountLimitExceededException
        case 'PAYMENT_ACCOUNT_UNAVAILABLE':
          throw PaymentReviewNotApplicableException
      }
    }

    this.logger.error(`Unexpected payment review error: ${error instanceof Error ? error.message : 'unknown error'}`)
    throw error
  }
}
