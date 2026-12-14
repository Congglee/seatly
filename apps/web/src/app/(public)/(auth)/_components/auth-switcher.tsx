'use client'

import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function AuthSwitcher() {
  return (
    <Button variant="secondary" onClick={() => toast.info('Đăng ký chưa khả dụng trong UI demo.')}>
      Đăng ký
    </Button>
  )
}
