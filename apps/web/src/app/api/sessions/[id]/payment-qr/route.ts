import { NextResponse } from 'next/server'

export const GET = () => {
  return NextResponse.json({ message: 'Endpoint chuyển sang /api/tabs/:tabId/payment-qr.' }, { status: 410 })
}

export const POST = () => {
  return NextResponse.json({ message: 'Endpoint chuyển sang /api/tabs/:tabId/payment-qr.' }, { status: 410 })
}
