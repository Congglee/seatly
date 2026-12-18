'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { loginBodySchema, type LoginBodyType } from '@seatly/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import SubmitButton from '@/components/submit-button'
import { getRoleHomePath } from '@/constants/auth'
import { getAuthErrorMessage } from '@/lib/utils/auth-error'
import { getSafeRedirectPath } from '@/lib/utils/redirect'
import { useLoginMutation } from '@/queries/use-auth'
import { useRouter } from 'next/navigation'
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
    <Card className="h-full w-full border-none bg-muted shadow-none md:w-[487px] dark:bg-card">
      <CardHeader className="flex items-center justify-center p-7 text-center">
        <CardTitle className="text-2xl">Chào mừng quay lại</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="p-7">
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <FormField
              name="email"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="email">Địa chỉ email</FormLabel>
                  <FormControl>
                    <Input {...field} id="email" type="email" autoComplete="email" placeholder="Nhập địa chỉ email" />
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
                  <FormControl>
                    <Input
                      {...field}
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {serverErrorMessage && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {serverErrorMessage}
              </p>
            )}
            <SubmitButton isLoading={loginMutation.isPending} size="lg" className="w-full">
              Đăng nhập
            </SubmitButton>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}
