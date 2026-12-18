import { NextRequest, NextResponse } from 'next/server'
import { fetchBackend } from '@/lib/auth/server'

interface RouteContext {
  params: Promise<{ token: string }>
}

export const GET = async (_request: NextRequest, { params }: RouteContext) => {
  const { token } = await params

  try {
    const backendResponse = await fetchBackend(`/guest/tables/${encodeURIComponent(token)}`)
    const payload = (await backendResponse.json().catch(() => null)) as unknown

    return NextResponse.json(payload ?? { message: 'Unable to load table information.' }, {
      status: backendResponse.status,
    })
  } catch {
    return NextResponse.json({ message: 'Unable to reach the backend service. Please try again.' }, { status: 503 })
  }
}
