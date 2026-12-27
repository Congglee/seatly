import { NextResponse } from 'next/server'

export const POST = () => {
  return NextResponse.json({ message: 'Endpoint chuyển sang /api/tabs/:tabId/abandon.' }, { status: 410 })
}
