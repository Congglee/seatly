import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

export const GET = (request: NextRequest) => {
  return forwardStaffRequest(request, '/tables')
}

export const POST = async (request: NextRequest) => {
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, '/tables', { method: 'POST', body: parsed.body })
}
