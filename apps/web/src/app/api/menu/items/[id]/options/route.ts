import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const GET = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params
  return forwardStaffRequest(request, `/menu/items/${encodeURIComponent(id)}/options`)
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, `/menu/items/${encodeURIComponent(id)}/options`, {
    method: 'POST',
    body: parsed.body,
  })
}
