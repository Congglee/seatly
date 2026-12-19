import { NextRequest } from 'next/server'
import { forwardStaffRequest } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const GET = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params

  return forwardStaffRequest(request, `/sessions/${encodeURIComponent(id)}/payment-qr`)
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { id } = await params

  return forwardStaffRequest(request, `/sessions/${encodeURIComponent(id)}/payment-qr`, {
    method: 'POST',
  })
}
