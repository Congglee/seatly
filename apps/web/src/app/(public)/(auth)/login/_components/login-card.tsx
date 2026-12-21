'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { loginBodySchema, type LoginBodyType } from '@seatly/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import SubmitButton from '@/components/submit-button'
import { getRoleHomePath } from '@/constants/auth'
import { getAuthErrorMessage } from '@/lib/utils/auth-error'
import { formatCurrency } from '@/lib/utils/currency'
import { getSafeRedirectPath } from '@/lib/utils/redirect'
import { useLoginMutation } from '@/queries/use-auth'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface LoginCardProps {
  redirectTo?: string
}

const defaultValues: LoginBodyType = {
  email: '',
  password: '',
}

const exampleOrderLines = [
  { name: 'Bánh xèo', quantity: 2, totalVnd: 130000 },
  { name: 'Chả giò', quantity: 1, totalVnd: 55000 },
  { name: 'Gỏi cuốn', quantity: 1, totalVnd: 45000 },
]

export default function LoginCard({ redirectTo }: LoginCardProps) {
  const router = useRouter()
  const loginMutation = useLoginMutation()
  const [showPassword, setShowPassword] = useState(false)
  const form = useForm<LoginBodyType>({
    resolver: zodResolver(loginBodySchema),
    defaultValues,
  })
  const serverErrorMessage = form.formState.errors.root?.server?.message

  const onSubmit = form.handleSubmit(
    async (values) => {
      if (loginMutation.isPending) return

      form.clearErrors('root')

      try {
        const result = await loginMutation.mutateAsync(values)
        const safeRedirect = getSafeRedirectPath(redirectTo)
        const target =
          safeRedirect && safeRedirect.startsWith('/manage') ? safeRedirect : getRoleHomePath(result.data.role)

        toast.success('Đăng nhập thành công')
        router.replace(target)
        router.refresh()
      } catch (submitError) {
        form.setError('root.server', { type: 'server', message: getAuthErrorMessage(submitError) })
      }
    },
    () => {
      form.clearErrors('root')
    },
  )

  return (
    <Card className="mx-auto grid w-full max-w-[560px] overflow-hidden rounded-2xl p-0 shadow-sm lg:max-w-[1080px] lg:grid-cols-[1.05fr_0.95fr]">
      <aside
        aria-label="Cách Seatly vận hành một ca phục vụ"
        className="hidden flex-col justify-between gap-8 bg-secondary p-8 lg:flex xl:p-10"
      >
        <div className="space-y-3">
          <p className="text-3xl leading-[1.15] font-semibold tracking-tight text-balance text-secondary-foreground xl:text-[2.25rem]">
            Cả ca phục vụ, trên cùng một phiếu.
          </p>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Khách gọi món tại bàn, bếp nhận đơn và nhân viên mang món ra đúng bàn.
          </p>
        </div>

        <figure
          aria-label="Ví dụ phiếu gọi món của Bàn 2"
          className="rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm"
        >
          <div className="flex items-start justify-between gap-4 border-b border-dashed border-border pb-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Ví dụ phiếu gọi món</p>
              <p className="mt-1 text-xl font-semibold tracking-tight">Bàn 2</p>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
              Lượt 1
            </span>
          </div>
          <ul className="divide-y divide-dashed divide-border">
            {exampleOrderLines.map((line) => (
              <li key={line.name} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="font-medium wrap-anywhere">{line.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">× {line.quantity}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatCurrency(line.totalVnd)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-border pt-3">
            <span className="text-sm text-muted-foreground">Tạm tính · 4 món</span>
            <span className="text-lg font-semibold text-primary-ink tabular-nums">
              {formatCurrency(exampleOrderLines.reduce((total, line) => total + line.totalVnd, 0))}
            </span>
          </div>
        </figure>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Gọi nhiều lượt · Bếp theo hạn hoàn thành · Một hóa đơn cho mỗi bàn
        </p>
      </aside>

      <div className="flex flex-col justify-center bg-card p-6 sm:p-10 lg:p-10 xl:p-12">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Chào mừng quay lại</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Đăng nhập bằng tài khoản được quán cấp để bắt đầu ca làm việc.
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
              <FormField
                name="email"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="email">Địa chỉ email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="Nhập địa chỉ email"
                        className="h-12 px-3.5 text-base md:text-base"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="password"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="password">Mật khẩu</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          {...field}
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Nhập mật khẩu"
                          className="h-12 px-3.5 pr-12 text-base md:text-base"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        aria-controls="password"
                        aria-pressed={showPassword}
                        className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword((visible) => !visible)}
                      >
                        {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {serverErrorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-foreground"
                >
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <p>{serverErrorMessage}</p>
                </div>
              )}
              <SubmitButton
                isLoading={loginMutation.isPending}
                size="lg"
                className="h-12 w-full text-base font-semibold"
              >
                Đăng nhập
              </SubmitButton>
            </form>
          </Form>

          <div className="mt-6 border-t border-border/70 pt-5">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Tài khoản do quán cấp cho chủ quán, nhân viên và bếp. Hệ thống sẽ mở đúng màn hình làm việc của bạn.
            </p>
          </div>
        </div>
      </div>
    </Card>
  )
}
