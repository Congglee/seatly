import { NextRequest } from 'next/server'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ qrId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { qrId } = await params

  return forwardGuestSessionRequest(
    request,
    (sessionId) => `/guest/sessions/${sessionId}/payment-qr/${encodeURIComponent(qrId)}/report-transfer`,
    { method: 'POST' },
  )
}
