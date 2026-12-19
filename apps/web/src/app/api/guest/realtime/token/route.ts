import { NextRequest } from 'next/server'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

export const POST = (request: NextRequest) => {
  return forwardGuestSessionRequest(request, (sessionId) => `/guest/sessions/${sessionId}/realtime-token`, {
    method: 'POST',
  })
}
