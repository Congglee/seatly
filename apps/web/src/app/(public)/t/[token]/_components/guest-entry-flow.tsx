'use client'

import GuestEntrySkeleton from '@/app/(public)/t/[token]/_components/guest-entry-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import SubmitButton from '@/components/submit-button'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { guestQueryKeys, useGuestTablePreviewQuery, useOpenGuestSessionMutation } from '@/queries/use-guest'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { UsersIcon } from '@phosphor-icons/react/dist/csr/Users'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

interface GuestEntryFlowProps {
  token: string
}

export default function GuestEntryFlow({ token }: GuestEntryFlowProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const previewQuery = useGuestTablePreviewQuery(token)
  const openSessionMutation = useOpenGuestSessionMutation()
  const [guestName, setGuestName] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (openSessionMutation.isPending) return

    setSubmitError(null)

    try {
      const session = await openSessionMutation.mutateAsync({
        qrToken: token,
        guestDisplayName: guestName.trim() || undefined,
      })

      queryClient.removeQueries({ queryKey: ['guest'] })
      queryClient.setQueryData(guestQueryKeys.session, session)
      toast.success(`Chào mừng đến ${session.table.name}`)
      router.replace('/guest/menu')
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
    }
  }

  if (previewQuery.isLoading) {
    return <GuestEntrySkeleton />
  }

  if (previewQuery.isError || !previewQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10">
          <ForkKnifeIcon className="size-7 text-destructive" weight="light" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Không thể vào bàn</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{getApiErrorMessage(previewQuery.error)}</p>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Vui lòng quét lại mã QR trên bàn hoặc nhờ nhân viên hỗ trợ.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void previewQuery.refetch()}
          disabled={previewQuery.isFetching}
        >
          <ArrowsClockwiseIcon className="size-4" />
          Thử lại
        </Button>
      </div>
    )
  }

  const { table, openSession } = previewQuery.data

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="flex size-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
            <ForkKnifeIcon className="size-9 text-primary" weight="duotone" />
          </div>
          <Badge className="absolute -top-2 -right-3 border-2 border-background bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground shadow-sm">
            {table.name}
          </Badge>
        </div>
      </div>
      <div className="space-y-1.5 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Chào mừng đến {table.name}</h1>
        <p className="mx-auto max-w-[280px] text-sm leading-relaxed text-muted-foreground">
          {openSession
            ? `Bàn đang có phiên "${openSession.guestDisplayName || table.name}". Bạn sẽ tham gia phiên này để xem thực đơn.`
            : 'Xem thực đơn của quán và bắt đầu phiên phục vụ cho bàn này.'}
        </p>
      </div>
      {table.capacity ? (
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <UsersIcon className="size-3.5" weight="light" />
          <span>Sức chứa tối đa {table.capacity} khách</span>
        </div>
      ) : null}
      <form onSubmit={handleSubmit} className="w-full space-y-4 pt-1">
        {!openSession ? (
          <div className="grid gap-2">
            <Label htmlFor="guest-display-name" className="text-sm font-medium text-foreground">
              Tên hiển thị của bàn (tuỳ chọn)
            </Label>
            <Input
              id="guest-display-name"
              type="text"
              placeholder={`Mặc định: ${table.name}`}
              maxLength={50}
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
              className="h-12 px-3.5 text-base md:text-base"
            />
            <p className="text-xs text-muted-foreground">
              Người mở phiên có thể đặt tên hiển thị; người vào sau không thay đổi được tên này.
            </p>
          </div>
        ) : null}
        {submitError ? (
          <p className="text-sm font-medium text-destructive" role="alert">
            {submitError}
          </p>
        ) : null}
        <SubmitButton
          isLoading={openSessionMutation.isPending}
          size="lg"
          className="h-12 w-full text-base font-semibold"
        >
          {openSession ? 'Tham gia phiên' : 'Vào bàn'}
          <ArrowRightIcon className="size-4" />
        </SubmitButton>
      </form>
    </div>
  )
}
