import { NextRequest } from 'next/server'
import { forwardStaffRequest } from '@/lib/auth/backend-proxy'

export const GET = (request: NextRequest) => {
  return forwardStaffRequest(request, `/audit-logs${request.nextUrl.search}`)
}
