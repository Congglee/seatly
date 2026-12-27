import { NextRequest } from 'next/server'
import { forwardStaffRequest } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ tabId: string }>
}

export const GET = async (request: NextRequest, { params }: RouteContext) => {
  const { tabId } = await params

  return forwardStaffRequest(request, `/tabs/${encodeURIComponent(tabId)}/payment-qr`)
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { tabId } = await params

  return forwardStaffRequest(request, `/tabs/${encodeURIComponent(tabId)}/payment-qr`, {
    method: 'POST',
  })
}
