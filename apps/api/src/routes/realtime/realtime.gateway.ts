import { Logger } from '@nestjs/common'
import { OnGatewayConnection, OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets'
import {
  billTabRealtimeEvents,
  orderRealtimeEvents,
  paymentQrRealtimeEvents,
  paymentRealtimeEvents,
  paymentReviewRealtimeEvents,
  paymentSettlementRealtimeEvents,
  serviceRequestRealtimeEvents,
  sessionRealtimeEvents,
  type BillTabClosedEventType,
  type BillTabCreatedEventType,
  type BillTabUpdatedEventType,
  type OrderBatchCreatedEventType,
  type OrderItemStatusChangedEventType,
  type OrderItemsMovedEventType,
  type PaymentConfirmedEventType,
  type PaymentQrChangedEventType,
  type PaymentReviewChangedEventType,
  type PaymentSettlementChangedEventType,
  type ServiceRequestCreatedEventType,
  type ServiceRequestUpdatedEventType,
  type SessionClosedEventType,
  type SessionTableMovedEventType,
} from '@seatly/shared'
import type { Server, Socket } from 'socket.io'
import { TokenService } from '../../shared/services/token.service'
import type { RealtimeTokenPayload } from '../../shared/types/jwt.type'

const staffRoom = (restaurantId: string) => `restaurant:${restaurantId}:staff`
const kitchenRoom = (restaurantId: string) => `restaurant:${restaurantId}:kitchen`
const ownerRoom = (restaurantId: string) => `restaurant:${restaurantId}:owner`
const sessionRoom = (sessionId: string) => `session:${sessionId}`
const tabRoom = (tabId: string) => `tab:${tabId}`

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer()
  server!: Server

  private readonly logger = new Logger(RealtimeGateway.name)

  constructor(private readonly tokenService: TokenService) {}

  afterInit(server: Server) {
    server.use((socket, next) => {
      const token = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined

      if (!token) {
        next(new Error('Unauthorized'))
        return
      }

      void this.tokenService
        .verifyRealtimeToken(token)
        .then((payload) => {
          socket.data.realtime = payload
          next()
        })
        .catch(() => {
          next(new Error('Unauthorized'))
        })
    })
  }

  handleConnection(client: Socket) {
    const payload = client.data.realtime as RealtimeTokenPayload | undefined

    if (!payload || typeof payload.exp !== 'number') {
      client.disconnect(true)
      return
    }

    const remainingMs = payload.exp * 1000 - Date.now()

    if (remainingMs <= 0) {
      client.disconnect(true)
      return
    }

    const expiryTimer = setTimeout(() => {
      client.disconnect(true)
    }, remainingMs)
    client.once('disconnect', () => {
      clearTimeout(expiryTimer)
    })

    if (payload.role === 'GUEST') {
      if (payload.sessionId) {
        void client.join(sessionRoom(payload.sessionId))
      }

      if (payload.tabId) {
        void client.join(tabRoom(payload.tabId))
      }

      return
    }

    if (payload.role === 'OWNER' || payload.role === 'EMPLOYEE') {
      void client.join(staffRoom(payload.restaurantId))
    }

    if (payload.role === 'OWNER') {
      void client.join(ownerRoom(payload.restaurantId))
    }

    if (payload.role === 'OWNER' || payload.role === 'KITCHEN') {
      void client.join(kitchenRoom(payload.restaurantId))
    }
  }

  emitBatchCreated(params: { restaurantId: string; payload: OrderBatchCreatedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(kitchenRoom(restaurantId))
        .to(staffRoom(restaurantId))
        .to(tabRoom(payload.tabId))
        .emit(orderRealtimeEvents.batchCreated, payload)
    })
  }

  emitItemStatusChanged(params: { restaurantId: string; payload: OrderItemStatusChangedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(kitchenRoom(restaurantId))
        .to(staffRoom(restaurantId))
        .to(tabRoom(payload.tabId))
        .emit(orderRealtimeEvents.itemStatusChanged, payload)
    })
  }

  emitItemsMoved(params: { restaurantId: string; payload: OrderItemsMovedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(kitchenRoom(restaurantId))
        .to(staffRoom(restaurantId))
        .to(tabRoom(payload.sourceTabId))
        .to(tabRoom(payload.targetTabId))
        .emit(billTabRealtimeEvents.itemsMoved, payload)
    })
  }

  emitServiceRequestCreated(params: { restaurantId: string; payload: ServiceRequestCreatedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params
      const target = payload.tabId ? tabRoom(payload.tabId) : sessionRoom(payload.sessionId)

      this.server.to(staffRoom(restaurantId)).to(target).emit(serviceRequestRealtimeEvents.created, payload)
    })
  }

  emitServiceRequestUpdated(params: { restaurantId: string; payload: ServiceRequestUpdatedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params
      const target = payload.tabId ? tabRoom(payload.tabId) : sessionRoom(payload.sessionId)

      this.server.to(staffRoom(restaurantId)).to(target).emit(serviceRequestRealtimeEvents.updated, payload)
    })
  }

  emitBillTabCreated(params: { restaurantId: string; payload: BillTabCreatedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(staffRoom(restaurantId))
        .to(kitchenRoom(restaurantId))
        .to(tabRoom(payload.tabId))
        .emit(billTabRealtimeEvents.created, payload)
    })
  }

  emitBillTabUpdated(params: { restaurantId: string; payload: BillTabUpdatedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(staffRoom(restaurantId))
        .to(kitchenRoom(restaurantId))
        .to(tabRoom(payload.tabId))
        .emit(billTabRealtimeEvents.updated, payload)
    })
  }

  emitBillTabClosed(params: { restaurantId: string; payload: BillTabClosedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server.to(staffRoom(restaurantId)).to(tabRoom(payload.tabId)).emit(billTabRealtimeEvents.closed, payload)
    })
  }

  emitSessionClosed(params: { restaurantId: string; payload: SessionClosedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(staffRoom(restaurantId))
        .to(sessionRoom(payload.sessionId))
        .to(kitchenRoom(restaurantId))
        .emit(sessionRealtimeEvents.closed, payload)
    })
  }

  emitSessionTableMoved(params: { restaurantId: string; payload: SessionTableMovedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(staffRoom(restaurantId))
        .to(kitchenRoom(restaurantId))
        .to(sessionRoom(payload.sessionId))
        .emit(sessionRealtimeEvents.tableMoved, payload)
    })
  }

  emitPaymentConfirmed(params: { restaurantId: string; payload: PaymentConfirmedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server.to(staffRoom(restaurantId)).to(tabRoom(payload.tabId)).emit(paymentRealtimeEvents.confirmed, payload)
    })
  }

  emitPaymentQrChanged(params: { restaurantId: string; payload: PaymentQrChangedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server.to(staffRoom(restaurantId)).to(tabRoom(payload.tabId)).emit(paymentQrRealtimeEvents.changed, payload)
    })
  }

  emitPaymentSettlementChanged(params: { restaurantId: string; payload: PaymentSettlementChangedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server
        .to(staffRoom(restaurantId))
        .to(tabRoom(payload.tabId))
        .emit(paymentSettlementRealtimeEvents.changed, payload)
    })
  }

  emitPaymentReviewChanged(params: { restaurantId: string; payload: PaymentReviewChangedEventType }) {
    this.safeEmit(() => {
      const { restaurantId, payload } = params

      this.server.to(ownerRoom(restaurantId)).emit(paymentReviewRealtimeEvents.changed, payload)
    })
  }

  private safeEmit(emit: () => void) {
    try {
      if (!this.server) {
        return
      }

      emit()
    } catch (error) {
      this.logger.warn(`Realtime emit failed: ${error instanceof Error ? error.message : 'unknown error'}`)
    }
  }
}
