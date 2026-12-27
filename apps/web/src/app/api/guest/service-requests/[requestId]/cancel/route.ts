import { NextRequest } from 'next/server'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ requestId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { requestId } = await params

  return forwardGuestTabRequest(
    request,
    (tabId) => `/guest/tabs/${tabId}/service-requests/${encodeURIComponent(requestId)}/cancel`,
    { method: 'POST' },
  )
}
