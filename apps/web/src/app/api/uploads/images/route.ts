import { NextRequest, NextResponse } from 'next/server'
import { forwardStaffRequest } from '@/lib/auth/backend-proxy'

export const POST = async (request: NextRequest) => {
  let formData: FormData

  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 })
  }

  return forwardStaffRequest(request, '/uploads/images', { method: 'POST', formData })
}
