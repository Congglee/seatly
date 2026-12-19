import { NextRequest } from 'next/server'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ itemId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { itemId } = await params

  return forwardGuestSessionRequest(
    request,
    (sessionId) => `/guest/sessions/${sessionId}/order-items/${encodeURIComponent(itemId)}/cancel`,
    { method: 'POST' },
  )
}
