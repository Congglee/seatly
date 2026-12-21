'use client'

import CancelOrderItemDialog from '@/app/manage/orders/_components/cancel-order-item-dialog'
import CheckoutSessionDialog from '@/app/manage/orders/_components/checkout-session-dialog'
import MoveTableDialog from '@/app/manage/tables/_components/move-table-dialog'
import Combobox from '@/components/combobox'
import QRCodeTable from '@/components/qrcode-table'
import SubmitButton from '@/components/submit-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { StaffRole } from '@/constants/auth'
import { tableStatusOptions } from '@/constants/options'
import { useConfirm } from '@/hooks/use-confirm'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { getTableLink } from '@/lib/utils/table-link'
import { escapeHtml } from '@/lib/utils/text'
import { useAuth } from '@/providers/auth-provider'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { useUpdateStaffItemStatusMutation } from '@/queries/use-orders'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import {
  useOpenStaffSessionMutation,
  useTablesQuery,
  useUpdateSessionDisplayNameMutation,
  useUpdateTableMutation,
} from '@/queries/use-tables'
import type { BillItemType, DiningTableStatus, StaffTableType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  Check,
  Copy,
  ExternalLink,
  Printer,
  QrCode,
  UserPlus,
} from 'lucide-react'
import Link from 'next/link'
import QRCode from 'qrcode'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

interface EditTableProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: StaffTableType | null
}

export default function EditTable({ open, onOpenChange, table }: EditTableProps) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const isOwner = profile.role === StaffRole.OWNER
  const tablesQuery = useTablesQuery()
  const updateTableMutation = useUpdateTableMutation()
  const openSessionMutation = useOpenStaffSessionMutation()
  const updateDisplayNameMutation = useUpdateSessionDisplayNameMutation()
  const updateItemStatusMutation = useUpdateStaffItemStatusMutation()
  const [ConfirmationDialog, confirm] = useConfirm(
    'Ngưng bàn',
    'Bàn đang hoạt động sẽ bị chuyển sang trạng thái tạm ngưng và mã QR sẽ không mở được phiên mới. Bạn có chắc không?',
    'destructive',
  )

  const currentTable = useMemo(() => {
    if (!table) return null
    return tablesQuery.data?.find((item) => item.id === table.id) ?? table
  }, [table, tablesQuery.data])

  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState<number>(0)
  const [status, setStatus] = useState<DiningTableStatus>('ACTIVE')
  const [openSessionName, setOpenSessionName] = useState('')
  const [displayNameDraft, setDisplayNameDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<{
    item: Pick<BillItemType, 'id' | 'nameSnapshot' | 'quantity'>
    contextLabel: string
  } | null>(null)
  const loadedTableIdRef = useRef<string | null>(null)
  const loadedSessionKeyRef = useRef<string | null>(null)

  useOrderRealtime({
    mode: 'staff',
    enabled: open && Boolean(currentTable?.currentSession),
    onEvent: (event) => {
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })

      if (
        event.type === 'payment.confirmed' ||
        event.type === 'session.closed' ||
        event.type === 'payment.settlement.changed' ||
        event.type === 'session.table_moved'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['tables'] })
      }

      if (event.type === 'payment.qr.changed' && event.payload.change === 'reported') {
        toast.info('Khách đã báo chuyển khoản')
      }

      if (event.type === 'payment.settlement.changed') {
        if (event.payload.settlementStatus === 'WAITING_SERVICE') {
          toast.info('Đã nhận đủ tiền thanh toán', {
            description: 'Bàn đang tạm khóa gọi thêm và chờ giao đủ món.',
          })
        } else if (event.payload.settlementStatus === 'REVIEW') {
          toast.warning('Bàn cần chủ quán đối soát thanh toán', {
            description: 'Không thu thêm tiền hoặc đóng phiên cho tới khi xử lý xong.',
          })
        }
      }
    },
    onConnect: () => {
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
      void queryClient.invalidateQueries({ queryKey: ['tables'] })
    },
    onTerminalTokenError: (error) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  useEffect(() => {
    if (!open || !currentTable) {
      loadedTableIdRef.current = null
      return
    }

    if (loadedTableIdRef.current === currentTable.id) return

    loadedTableIdRef.current = currentTable.id
    setName(currentTable.name)
    setCapacity(currentTable.capacity ?? 4)
    setStatus(currentTable.status)
    setFormError(null)
    setOpenSessionName('')
  }, [currentTable, open])

  useEffect(() => {
    if (!open || !currentTable?.currentSession) {
      loadedSessionKeyRef.current = null
      return
    }

    const sessionData = currentTable.currentSession
    const sessionKey = `${sessionData.id}:${sessionData.guestDisplayName ?? ''}`

    if (loadedSessionKeyRef.current === sessionKey) return

    loadedSessionKeyRef.current = sessionKey
    setDisplayNameDraft(sessionData.guestDisplayName ?? '')
  }, [currentTable, open])

  const handleCopyUrl = useCallback(() => {
    if (!currentTable) return

    if (!navigator.clipboard) {
      toast.error('Trình duyệt không hỗ trợ sao chép URL')
      return
    }

    navigator.clipboard
      .writeText(getTableLink(currentTable.qrToken))
      .then(() => {
        setCopied(true)
        toast.success('Đã sao chép URL')
        window.setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => toast.error('Không thể sao chép URL'))
  }, [currentTable])

  const handlePrintQr = async () => {
    if (!currentTable) return

    try {
      const dataUrl = await QRCode.toDataURL(getTableLink(currentTable.qrToken), { width: 320, margin: 2 })
      const printWindow = window.open('', '_blank', 'width=520,height=720')

      if (!printWindow) {
        toast.error('Trình duyệt đã chặn cửa sổ in. Vui lòng cho phép popup và thử lại.')
        return
      }

      const safeName = escapeHtml(currentTable.name)
      const safeUrl = escapeHtml(getTableLink(currentTable.qrToken))

      printWindow.document.write(`<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>Mã QR ${safeName}</title>
    <style>
      body { font-family: system-ui, sans-serif; display: flex; justify-content: center; padding: 32px; color: #111; }
      .card { text-align: center; border: 1px solid #ddd; border-radius: 16px; padding: 28px 32px; max-width: 360px; }
      h1 { font-size: 22px; margin: 0 0 4px; }
      p { font-size: 13px; color: #555; margin: 0 0 18px; }
      img { width: 300px; height: 300px; }
      code { display: block; margin-top: 14px; font-size: 10px; word-break: break-all; color: #777; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${safeName}</h1>
      <p>Quét mã QR để xem thực đơn và gọi món</p>
      <img src="${dataUrl}" alt="QR ${safeName}" />
      <code>${safeUrl}</code>
    </div>
  </body>
</html>`)
      printWindow.document.close()
      printWindow.focus()
      window.setTimeout(() => printWindow.print(), 250)
    } catch {
      toast.error('Không thể tạo mã QR để in.')
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!currentTable || updateTableMutation.isPending) return

    const trimmedName = name.trim()

    if (!trimmedName) {
      setFormError('Vui lòng nhập tên bàn.')
      return
    }

    if (capacity <= 0) {
      setFormError('Sức chứa phải lớn hơn 0.')
      return
    }

    setFormError(null)

    try {
      await updateTableMutation.mutateAsync({
        id: currentTable.id,
        body: {
          name: trimmedName,
          capacity,
          ...(isOwner && status !== currentTable.status ? { status } : {}),
        },
      })
      toast.success('Cập nhật bàn thành công')
      onOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  }

  const handleStatusChange = async (nextStatus: DiningTableStatus) => {
    if (!currentTable || nextStatus === currentTable.status) return

    if (nextStatus === 'INACTIVE') {
      const confirmed = await confirm()
      if (!confirmed) return
    }

    try {
      await updateTableMutation.mutateAsync({
        id: currentTable.id,
        body: { status: nextStatus },
      })
      setStatus(nextStatus)
      toast.success(nextStatus === 'ACTIVE' ? 'Đã kích hoạt bàn' : 'Đã ngưng bàn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleOpenSession = async () => {
    if (!currentTable || openSessionMutation.isPending) return

    try {
      await openSessionMutation.mutateAsync({
        tableId: currentTable.id,
        guestDisplayName: openSessionName.trim() || undefined,
      })
      setOpenSessionName('')
      toast.success('Đã mở phiên cho bàn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleUpdateDisplayName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!currentTable?.currentSession || updateDisplayNameMutation.isPending) return

    const trimmedName = displayNameDraft.trim()

    if (!trimmedName) {
      toast.error('Vui lòng nhập tên hiển thị.')
      return
    }

    try {
      await updateDisplayNameMutation.mutateAsync({
        id: currentTable.currentSession.id,
        body: { guestDisplayName: trimmedName },
      })
      toast.success('Đã cập nhật tên hiển thị')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleCancelSubmit = async (note: string) => {
    if (!cancelTarget) return

    await updateItemStatusMutation.mutateAsync({
      itemId: cancelTarget.item.id,
      body: {
        status: 'CANCELLED',
        note,
      },
    })
    toast.success('Đã huỷ món')
  }

  const session = currentTable?.currentSession ?? null
  const qrUrl = currentTable ? getTableLink(currentTable.qrToken) : ''

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(value) => {
          if (!value) {
            setCopied(false)
            setFormError(null)
            setCheckoutOpen(false)
            setMoveOpen(false)
            setCancelTarget(null)
          }
          onOpenChange(value)
        }}
      >
        <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Chỉnh sửa bàn</SheetTitle>
            <SheetDescription>Cập nhật thông tin bàn, mã QR và phiên phục vụ.</SheetDescription>
          </SheetHeader>
          {currentTable ? (
            <>
              <form onSubmit={handleSubmit} className="space-y-4 pt-4" noValidate>
                <div className="grid gap-2">
                  <Label htmlFor="table-name">Tên bàn</Label>
                  <Input
                    id="table-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ví dụ: Bàn 1"
                    maxLength={40}
                    autoComplete="off"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="table-capacity">Sức chứa</Label>
                  <Input
                    id="table-capacity"
                    type="number"
                    min={1}
                    max={100}
                    value={capacity}
                    onChange={(event) => setCapacity(Number(event.target.value))}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="table-status">Trạng thái bàn</Label>
                  {isOwner ? (
                    <Combobox
                      id="table-status"
                      value={status}
                      options={tableStatusOptions}
                      onChange={(value) => void handleStatusChange(value as DiningTableStatus)}
                      placeholder="Chọn trạng thái"
                      emptyText="Không tìm thấy trạng thái"
                    />
                  ) : (
                    <>
                      <Input id="table-status" value={status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm ngưng'} readOnly />
                      <p className="text-xs text-muted-foreground">Chỉ chủ quán mới có thể ngưng hoặc kích hoạt bàn.</p>
                    </>
                  )}
                </div>
                {formError ? (
                  <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                ) : null}
                <SubmitButton className="!mt-2 w-full" isLoading={updateTableMutation.isPending}>
                  Lưu thay đổi
                </SubmitButton>
              </form>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm font-medium">Mã QR của bàn</Label>
                </div>
                <div className="space-y-4 rounded-xl border border-border/60 bg-muted/30 p-5">
                  <div className="flex justify-center">
                    <QRCodeTable token={currentTable.qrToken} tableName={currentTable.name} width={220} />
                  </div>
                  <Separator />
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium tracking-wider text-muted-foreground">
                      URL gọi món của bàn
                    </span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-2.5">
                      <code className="flex-1 text-xs leading-relaxed break-all font-mono text-foreground/80 select-all">
                        {qrUrl}
                      </code>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={handleCopyUrl}
                          className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                          aria-label="Sao chép URL"
                        >
                          {copied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Link
                          href={qrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                          aria-label="Mở URL trong tab mới"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full gap-1.5"
                    onClick={() => void handlePrintQr()}
                  >
                    <Printer className="size-4" />
                    In mã QR
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm font-medium">Phiên phục vụ</Label>
                </div>
                {session ? (
                  <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        {session.guestDisplayName || currentTable.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mở lúc {formatDateTimeToShortLocaleString(session.openedAt)} · Đã {session.elapsedMinutes} phút
                      </p>
                    </div>
                    {session.isLongSession ? (
                      <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                        Phiên đã vượt ngưỡng cảnh báo, nên kiểm tra và chốt thanh toán cho bàn.
                      </p>
                    ) : null}
                    <form
                      onSubmit={handleUpdateDisplayName}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <Input
                        value={displayNameDraft}
                        onChange={(event) => setDisplayNameDraft(event.target.value)}
                        placeholder="Tên hiển thị của phiên"
                        maxLength={50}
                        aria-label="Tên hiển thị của phiên"
                      />
                      <SubmitButton
                        variant="outline"
                        className="h-11 shrink-0"
                        isLoading={updateDisplayNameMutation.isPending}
                      >
                        Lưu tên
                      </SubmitButton>
                    </form>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-11 w-full gap-1.5"
                      onClick={() => setMoveOpen(true)}
                    >
                      <ArrowLeftRight className="size-3.5" />
                      Chuyển bàn
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-11 w-full gap-1.5"
                      onClick={() => setCheckoutOpen(true)}
                    >
                      <Banknote className="size-3.5" />
                      Thanh toán &amp; đóng phiên
                    </Button>
                  </div>
                ) : currentTable.status === 'ACTIVE' ? (
                  <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">
                      Bàn đang trống. Bạn có thể mở phiên thay khách hoặc để khách tự quét mã QR.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        value={openSessionName}
                        onChange={(event) => setOpenSessionName(event.target.value)}
                        placeholder={`Tên hiển thị (mặc định: ${currentTable.name})`}
                        maxLength={50}
                        aria-label="Tên hiển thị khi mở phiên"
                      />
                      <SubmitButton
                        variant="outline"
                        className="h-11 shrink-0"
                        isLoading={openSessionMutation.isPending}
                        onClick={() => void handleOpenSession()}
                      >
                        Mở phiên
                      </SubmitButton>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-xs text-muted-foreground">
                    Bàn đang tạm ngưng nên không thể mở phiên hoặc quét mã QR.
                  </p>
                )}
              </div>
            </>
          ) : null}
          <ConfirmationDialog />
        </SheetContent>
      </Sheet>
      <CheckoutSessionDialog
        open={checkoutOpen && Boolean(session)}
        sessionId={session?.id ?? null}
        onOpenChange={(value) => setCheckoutOpen(value)}
        onRequestCancelItem={(item, contextLabel) => setCancelTarget({ item, contextLabel })}
      />
      <CancelOrderItemDialog
        open={cancelTarget !== null}
        onOpenChange={(value) => {
          if (!value) setCancelTarget(null)
        }}
        item={cancelTarget?.item ?? null}
        contextLabel={cancelTarget?.contextLabel ?? ''}
        onSubmit={handleCancelSubmit}
      />
      <MoveTableDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        table={currentTable}
        onMoved={() => {
          setMoveOpen(false)
          onOpenChange(false)
        }}
      />
    </>
  )
}
