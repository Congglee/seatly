import { NextRequest } from 'next/server'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

export const POST = (request: NextRequest) => {
  return forwardGuestTabRequest(request, (tabId) => `/guest/tabs/${tabId}/realtime-token`, {
    method: 'POST',
  })
}
