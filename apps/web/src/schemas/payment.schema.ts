export type MockCreateGuestQrPaymentResType = {
  message: string
  data: {
    paymentId: string
    code: string
    amount: number
    qrUrl: string
    expiresAt: string
    bankAccount: string
    bankCode: string
    unpaidOrderCount: number
    hasProcessingOrders: boolean
  }
}
