import { NextRequest } from 'next/server'
import { parseJsonBody } from '@/lib/auth/backend-proxy'
import { forwardGuestTabRequest } from '@/lib/guest/backend'

export const GET = (request: NextRequest) => {
  return forwardGuestTabRequest(request, (tabId) => `/guest/tabs/${tabId}/service-requests`)
}

export const POST = async (request: NextRequest) => {
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardGuestTabRequest(request, (tabId) => `/guest/tabs/${tabId}/service-requests`, {
    method: 'POST',
    body: JSON.stringify(parsed.body),
  })
}
