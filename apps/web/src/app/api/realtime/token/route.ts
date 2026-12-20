import { NextRequest } from 'next/server'
import { forwardStaffRequest } from '@/lib/auth/backend-proxy'

export const POST = (request: NextRequest) => {
  return forwardStaffRequest(request, '/realtime/token', { method: 'POST' })
}
