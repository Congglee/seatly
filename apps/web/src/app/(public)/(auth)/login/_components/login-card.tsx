'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import SubmitButton from '@/components/submit-button'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.35 11.1h-9.18v3.64h5.27c-.23 1.2-.93 2.22-1.98 2.9v2.4h3.2c1.87-1.72 2.95-4.26 2.95-7.28 0-.62-.06-1.22-.16-1.8z"
      />
      <path
        fill="#34A853"
        d="M12.17 21.6c2.56 0 4.71-.85 6.28-2.3l-3.2-2.4c-.89.6-2.03.96-3.08.96-2.37 0-4.38-1.6-5.1-3.75H3.76v2.48c1.55 3.08 4.73 5.01 8.41 5.01z"
      />
      <path
        fill="#FBBC05"
        d="M7.07 14.11c-.18-.54-.28-1.11-.28-1.7 0-.59.1-1.16.28-1.7V8.23H3.76A9.45 9.45 0 0 0 2.75 12.4c0 1.52.36 2.96 1.01 4.17l3.31-2.46z"
      />
      <path
        fill="#EA4335"
        d="M12.17 6.15c1.39 0 2.64.48 3.62 1.42l2.72-2.72C16.88 3.31 14.73 2.4 12.17 2.4 8.49 2.4 5.31 4.33 3.76 7.41l3.31 2.46c.72-2.15 2.73-3.72 5.1-3.72z"
      />
    </svg>
  )
}

export default function LoginCard() {
  const router = useRouter()
  const [email, setEmail] = useState('owner@seatly.vn')
  const [password, setPassword] = useState('seatly-demo')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Email không hợp lệ')
      return
    }

    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự')
      return
    }

    setError(null)
    setIsSubmitting(true)

    window.setTimeout(() => {
      toast.success('Đăng nhập thành công (UI demo)')
      router.push('/manage/dashboard')
    }, 450)
  }

  return (
    <Card className="h-full w-full border-none bg-muted shadow-none md:w-[487px] dark:bg-card">
      <CardHeader className="flex items-center justify-center p-7 text-center">
        <CardTitle className="text-2xl">Chào mừng quay lại</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="p-7">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Địa chỉ email</Label>
            <Input
              id="email"
              type="email"
              placeholder="Nhập địa chỉ email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(error)}
            />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password">Mật khẩu</Label>
              <button
                type="button"
                onClick={() => toast.info('Tính năng quên mật khẩu chưa khả dụng trong UI demo.')}
                className="ml-auto inline-block text-sm underline"
              >
                Quên mật khẩu?
              </button>
            </div>
            <Input
              id="password"
              type="password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(error)}
            />
          </div>
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          <SubmitButton isLoading={isSubmitting} size="lg" className="w-full">
            Đăng nhập
          </SubmitButton>
        </form>
      </CardContent>
      <Separator />
      <CardContent className="flex flex-col p-7">
        <Button
          variant="outline"
          size="lg"
          className="w-full hover:bg-secondary hover:text-secondary-foreground"
          onClick={() => toast.info('Đăng nhập Google chưa khả dụng trong UI demo.')}
        >
          <GoogleIcon className="mr-2 size-5" />
          Đăng nhập bằng Google
        </Button>
      </CardContent>
      <Separator />
      <CardContent className="flex items-center justify-center p-4">
        <p className="text-sm font-medium text-muted-foreground">
          Chưa có tài khoản?{' '}
          <button
            type="button"
            onClick={() => toast.info('Đăng ký chưa khả dụng trong UI demo.')}
            className="text-primary hover:underline"
          >
            Đăng ký
          </button>
        </p>
      </CardContent>
    </Card>
  )
}
