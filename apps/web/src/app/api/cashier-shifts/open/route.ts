import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

export const POST = async (request: NextRequest) => {
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, '/cashier-shifts/open', {
    method: 'POST',
    body: parsed.body,
  })
}
