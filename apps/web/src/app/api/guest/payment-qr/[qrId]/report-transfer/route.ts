import { NextRequest } from 'next/server'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ qrId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { qrId } = await params

  return forwardGuestTabRequest(
    request,
    (tabId) => `/guest/tabs/${tabId}/payment-qr/${encodeURIComponent(qrId)}/report-transfer`,
    { method: 'POST' },
  )
}
