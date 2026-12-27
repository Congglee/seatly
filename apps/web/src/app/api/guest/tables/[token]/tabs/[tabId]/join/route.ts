import { NextRequest } from 'next/server'
import { forwardGuestTabEntry } from '@/lib/guest/backend'

interface RouteContext {
  params: Promise<{ token: string; tabId: string }>
}

export const POST = async (_request: NextRequest, { params }: RouteContext) => {
  const { token, tabId } = await params

  return forwardGuestTabEntry(`/guest/tables/${encodeURIComponent(token)}/tabs/${encodeURIComponent(tabId)}/join`, {
    method: 'POST',
  })
}
