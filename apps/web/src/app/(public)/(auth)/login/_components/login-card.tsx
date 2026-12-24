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
import { getSafeRedirectPath } from '@/lib/utils/redirect'
import { useLoginMutation } from '@/queries/use-auth'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import Image from 'next/image'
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
    <Card className="mx-auto grid w-full max-w-[560px] overflow-hidden rounded-2xl p-0 shadow-sm lg:max-w-[1080px] lg:grid-cols-2">
      <aside className="relative hidden min-h-[560px] lg:block">
        <Image
          src="/images/login-service-illustration.jpg"
          alt="Minh họa một ca phục vụ tại Seatly: nhân viên bưng món, bếp nhận phiếu gọi món và mâm cơm chung trên bàn."
          fill
          sizes="(min-width: 1024px) 540px, 1px"
          className="object-cover"
        />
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
