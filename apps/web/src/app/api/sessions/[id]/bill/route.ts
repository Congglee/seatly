import { NextResponse } from 'next/server'

export const GET = () => {
  return NextResponse.json({ message: 'Endpoint chuyển sang /api/tabs/:tabId/bill.' }, { status: 410 })
}
