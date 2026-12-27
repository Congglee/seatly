import { NextRequest } from 'next/server'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

export const GET = (request: NextRequest) => {
  return forwardGuestTabRequest(request, (tabId) => `/guest/tabs/${tabId}/payment-result`)
}
