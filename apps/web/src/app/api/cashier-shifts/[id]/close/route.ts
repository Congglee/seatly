import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, `/cashier-shifts/${encodeURIComponent(id)}/close`, {
    method: 'POST',
    body: parsed.body,
  })
}
