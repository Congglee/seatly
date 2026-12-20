import { NextRequest } from 'next/server'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

export const GET = (request: NextRequest) => {
  return forwardGuestSessionRequest(request, (sessionId) => `/guest/sessions/${sessionId}/payment-result`)
}
