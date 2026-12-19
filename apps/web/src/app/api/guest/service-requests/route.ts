import { NextRequest } from 'next/server'
import { parseJsonBody } from '@/lib/auth/backend-proxy'
import { forwardGuestSessionRequest } from '@/lib/guest/backend'

export const GET = (request: NextRequest) => {
  return forwardGuestSessionRequest(request, (sessionId) => `/guest/sessions/${sessionId}/service-requests`)
}

export const POST = async (request: NextRequest) => {
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardGuestSessionRequest(request, (sessionId) => `/guest/sessions/${sessionId}/service-requests`, {
    method: 'POST',
    body: JSON.stringify(parsed.body),
  })
}
