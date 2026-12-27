import { NextRequest } from 'next/server'
import { forwardStaffRequest, parseJsonBody } from '@/lib/auth/backend-proxy'

interface RouteContext {
  params: Promise<{ tabId: string }>
}

export const POST = async (request: NextRequest, { params }: RouteContext) => {
  const { tabId } = await params
  const parsed = await parseJsonBody(request)

  if (!parsed.ok) {
    return parsed.response
  }

  return forwardStaffRequest(request, `/tabs/${encodeURIComponent(tabId)}/items/move`, {
    method: 'POST',
    body: parsed.body,
  })
}
