import { NextRequest } from 'next/server'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ itemId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { itemId } = await params

  return forwardGuestTabRequest(
    request,
    (tabId) => `/guest/tabs/${tabId}/order-items/${encodeURIComponent(itemId)}/cancel`,
    { method: 'POST' },
  )
}
