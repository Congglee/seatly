'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import SubmitButton from '@/components/submit-button'
import { getRoleHomePath } from '@/constants/auth'
import { getAuthErrorMessage } from '@/lib/utils/auth-error'
import { useLoginMutation } from '@/queries/use-auth'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

interface LoginCardProps {
  redirectTo?: string
}

const getSafeRedirectPath = (value?: string) => {
  if (!value || typeof value !== 'string') return null
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null
  return value
}

export default function LoginCard({ redirectTo }: LoginCardProps) {
  const router = useRouter()
  const loginMutation = useLoginMutation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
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

    try {
      const result = await loginMutation.mutateAsync({ email: email.trim(), password })
      const safeRedirect = getSafeRedirectPath(redirectTo)
      const target =
        safeRedirect && safeRedirect.startsWith('/manage') ? safeRedirect : getRoleHomePath(result.data.role)

      toast.success('Đăng nhập thành công')
      router.replace(target)
      router.refresh()
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError))
    }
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
              autoComplete="email"
              placeholder="Nhập địa chỉ email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(error)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Mật khẩu</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(error)}
            />
          </div>
          {error && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <SubmitButton isLoading={loginMutation.isPending} size="lg" className="w-full">
            Đăng nhập
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  )
}
