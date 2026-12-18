import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const PATCH = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, `/menu/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: parsed.body,
  })
}

export const DELETE = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params
  return forwardStaffRequest(request, `/menu/categories/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
