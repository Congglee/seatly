import { NextRequest } from 'next/server'
import { parseJsonBody } from '@/lib/auth/backend-proxy'
import { forwardGuestTabEntry } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ token: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { token } = await params
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardGuestTabEntry(`/guest/tables/${encodeURIComponent(token)}/tabs`, {
    method: 'POST',
    body: JSON.stringify(parsed.body),
  })
}
