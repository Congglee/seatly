import { NextResponse } from 'next/server'

export const POST = () => {
  return NextResponse.json(
    { message: 'Guest session endpoint has been replaced. Please rescan the table QR code.' },
    { status: 410 },
  )
}
