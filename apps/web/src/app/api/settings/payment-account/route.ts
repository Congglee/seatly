import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

export const GET = (request: NextRequest) => {
  return forwardStaffRequest(request, '/settings/payment-account')
}

export const PUT = async (request: NextRequest) => {
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, '/settings/payment-account', {
    method: 'PUT',
    body: parsed.body,
  })
}
