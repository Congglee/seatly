import { NextRequest } from 'next/server'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ requestId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { requestId } = await params

  return forwardGuestSessionRequest(
    request,
    (sessionId) => `/guest/sessions/${sessionId}/service-requests/${encodeURIComponent(requestId)}/cancel`,
    { method: 'POST' },
  )
}
