'use client'

import GuestEntrySkeleton from '@/app/(public)/t/[token]/_components/guest-entry-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import SubmitButton from '@/components/submit-button'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  guestQueryKeys,
  useCreateGuestTabMutation,
  useGuestTablePreviewQuery,
  useJoinGuestTabMutation,
} from '@/queries/use-guest'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { UsersIcon } from '@phosphor-icons/react/dist/csr/Users'
import type { GuestTablePreviewTabType } from '@seatly/shared'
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
  const createTabMutation = useCreateGuestTabMutation()
  const joinTabMutation = useJoinGuestTabMutation()
  const [tabLabel, setTabLabel] = useState('')
  const [joiningTabId, setJoiningTabId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isSubmitting = createTabMutation.isPending || joinTabMutation.isPending

  const completeEntry = (entry: Awaited<ReturnType<typeof createTabMutation.mutateAsync>>) => {
    queryClient.removeQueries({ queryKey: ['guest'] })
    queryClient.removeQueries({ queryKey: paymentQrQueryKeys.guest })
    queryClient.setQueryData(guestQueryKeys.tab, entry)
    toast.success(`Chào mừng đến ${entry.session.table.name} · ${entry.tab.label}`)
    router.replace('/guest/menu')
  }

  const handleJoinTab = async (tab: GuestTablePreviewTabType) => {
    if (isSubmitting) return

    setSubmitError(null)
    setJoiningTabId(tab.id)

    try {
      const entry = await joinTabMutation.mutateAsync({ token, tabId: tab.id })
      completeEntry(entry)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
      void previewQuery.refetch()
    } finally {
      setJoiningTabId(null)
    }
  }

  const handleCreateTab = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isSubmitting) return

    setSubmitError(null)

    try {
      const entry = await createTabMutation.mutateAsync({
        token,
        label: tabLabel.trim() || undefined,
      })
      completeEntry(entry)
    } catch (error) {
      setSubmitError(getApiErrorMessage(error))
      void previewQuery.refetch()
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
  const openTabs = openSession?.tabs ?? []
  const defaultNextLabel = openSession ? 'Nhóm tiếp theo' : 'Nhóm 1'
  const hasOpenTabs = Boolean(openSession && openTabs.length > 0)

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
        <p className="mx-auto max-w-[300px] text-sm leading-relaxed text-muted-foreground">
          {hasOpenTabs
            ? 'Bàn đang có nhiều nhóm cùng dùng chung. Chọn đúng nhóm của bạn hoặc tạo nhóm mới để có hóa đơn riêng.'
            : openSession
              ? 'Bàn đang có phiên phục vụ mở. Hãy tạo nhóm thanh toán để bắt đầu gọi món.'
              : 'Bàn đang trống. Xem thực đơn và mở nhóm thanh toán đầu tiên cho bàn này.'}
        </p>
      </div>
      {table.capacity ? (
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <UsersIcon className="size-3.5" weight="light" />
          <span>Sức chứa tối đa {table.capacity} khách</span>
        </div>
      ) : null}
      {hasOpenTabs ? (
        <>
          <div className="w-full space-y-2">
            <p className="text-sm font-medium text-foreground">Chọn nhóm của bạn</p>
            <div className="space-y-2">
              {openTabs.map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between gap-3 rounded-xl px-3.5 py-3 text-left"
                  disabled={isSubmitting}
                  onClick={() => void handleJoinTab(tab)}
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{tab.label}</span>
                  {joiningTabId === tab.id ? (
                    <CircleNotchIcon className="size-4 animate-spin" />
                  ) : (
                    <ArrowRightIcon className="size-4" />
                  )}
                </Button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Mỗi nhóm có hóa đơn và mã thanh toán riêng. Ứng dụng không tự ghép bạn vào nhóm khác.
            </p>
          </div>
          <div className="flex w-full items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground">Hoặc tạo nhóm mới</span>
            <Separator className="flex-1" />
          </div>
        </>
      ) : null}
      {submitError ? (
        <p className="w-full text-sm font-medium text-destructive" role="alert">
          {submitError}
        </p>
      ) : null}
      <form onSubmit={handleCreateTab} className="w-full space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="guest-tab-label" className="text-sm font-medium text-foreground">
            Tên nhóm (tuỳ chọn)
          </Label>
          <Input
            id="guest-tab-label"
            type="text"
            placeholder={`Mặc định: ${defaultNextLabel}`}
            maxLength={50}
            value={tabLabel}
            onChange={(event) => setTabLabel(event.target.value)}
            className="h-12 px-3.5 text-base md:text-base"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {openSession
              ? 'Hệ thống tự đánh số nhóm tiếp theo nếu bạn để trống. Người vào sau không đổi được tên nhóm.'
              : 'Mặc định là "Nhóm 1". Bạn có thể đặt tên khác để mọi người trong nhóm dễ nhận biết.'}
          </p>
        </div>
        <SubmitButton
          isLoading={createTabMutation.isPending}
          disabled={isSubmitting}
          size="lg"
          className="h-12 w-full text-base font-semibold"
        >
          {hasOpenTabs ? 'Tạo nhóm mới' : 'Vào bàn'}
          <ArrowRightIcon className="size-4" />
        </SubmitButton>
      </form>
    </div>
  )
}
