'use client'

import SessionTabsStrip from '@/app/manage/_components/session-tabs-strip'
import CheckoutSessionPanel from '@/app/manage/orders/_components/checkout-session-panel'
import MoveTableStep from '@/app/manage/tables/_components/move-table-dialog'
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
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { getTableLink } from '@/lib/utils/table-link'
import { escapeHtml } from '@/lib/utils/text'
import { useAuth } from '@/providers/auth-provider'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import {
  useOpenStaffSessionMutation,
  useTablesQuery,
  useUpdateSessionDisplayNameMutation,
  useUpdateTableMutation,
} from '@/queries/use-tables'
import type { DiningTableStatus, StaffTableType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'
import { PrinterIcon } from '@phosphor-icons/react/dist/csr/Printer'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'
import { UserPlusIcon } from '@phosphor-icons/react/dist/csr/UserPlus'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import Link from 'next/link'
import QRCode from 'qrcode'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

type TableSheetMode = 'service' | 'config' | 'checkout' | 'move'

interface EditTableProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: StaffTableType | null
  initialView?: 'service' | 'config'
}

export default function EditTable({ open, onOpenChange, table, initialView = 'service' }: EditTableProps) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const isOwner = profile.role === StaffRole.OWNER
  const tablesQuery = useTablesQuery()
  const updateTableMutation = useUpdateTableMutation()
  const openSessionMutation = useOpenStaffSessionMutation()
  const updateDisplayNameMutation = useUpdateSessionDisplayNameMutation()

  const currentTable = useMemo(() => {
    if (!table) return null
    return tablesQuery.data?.find((item) => item.id === table.id) ?? table
  }, [table, tablesQuery.data])

  const [mode, setMode] = useState<TableSheetMode>(initialView)
  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState<number>(0)
  const [status, setStatus] = useState<DiningTableStatus>('ACTIVE')
  const [pendingDisable, setPendingDisable] = useState(false)
  const [openSessionName, setOpenSessionName] = useState('')
  const [displayNameDraft, setDisplayNameDraft] = useState('')
  const [checkoutTabId, setCheckoutTabId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const loadedTableIdRef = useRef<string | null>(null)
  const loadedSessionKeyRef = useRef<string | null>(null)
  const scrollTopRef = useRef(0)
  const previousFocusKeyRef = useRef<string | null>(null)
  const tableMutationInFlightRef = useRef(false)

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
        event.type === 'session.table_moved' ||
        event.type === 'bill_tab.created' ||
        event.type === 'bill_tab.updated' ||
        event.type === 'bill_tab.closed' ||
        event.type === 'order.items_moved'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['tables'] })
        void queryClient.invalidateQueries({ queryKey: ['sessions'] })
      }

      if (
        event.type === 'bill_tab.created' ||
        event.type === 'bill_tab.updated' ||
        event.type === 'bill_tab.closed' ||
        event.type === 'order.items_moved' ||
        event.type === 'item.status_changed'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['orders'] })
      }

      if (event.type === 'payment.qr.changed' && event.payload.change === 'reported') {
        toast.info('Khách đã báo chuyển khoản')
      }

      if (event.type === 'payment.settlement.changed') {
        if (event.payload.settlementStatus === 'WAITING_SERVICE') {
          toast.info('Một nhóm đã nhận đủ tiền thanh toán', {
            description: 'Nhóm đó đang tạm khóa gọi thêm và chờ giao đủ món.',
          })
        } else if (event.payload.settlementStatus === 'REVIEW') {
          toast.warning('Một nhóm cần chủ quán đối soát thanh toán', {
            description: 'Không thu thêm tiền hoặc đóng nhóm cho tới khi xử lý xong.',
          })
        }
      }
    },
    onConnect: () => {
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
      void queryClient.invalidateQueries({ queryKey: ['tables'] })
      void queryClient.invalidateQueries({ queryKey: ['sessions'] })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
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
    setMode(initialView)
    setName(currentTable.name)
    setCapacity(currentTable.capacity ?? 4)
    setStatus(currentTable.status)
    setPendingDisable(false)
    setFormError(null)
    setOpenSessionName('')
    setCheckoutTabId(null)
  }, [currentTable, initialView, open])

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
    setCheckoutTabId(null)
  }, [currentTable, open])

  const getSheetScrollContainer = () => document.querySelector<HTMLElement>('[data-slot="sheet-content"]')

  const switchMode = (nextMode: TableSheetMode) => {
    if (mode === 'service' && nextMode !== 'service') {
      scrollTopRef.current = getSheetScrollContainer()?.scrollTop ?? 0
      const activeElement = document.activeElement
      previousFocusKeyRef.current =
        activeElement instanceof HTMLElement ? (activeElement.dataset.tableReturnFocus ?? null) : null
    }
    setMode(nextMode)
    setPendingDisable(false)
    window.requestAnimationFrame(() => {
      const container = getSheetScrollContainer()
      if (!container) return
      if (nextMode === 'service') {
        container.scrollTop = scrollTopRef.current
        const focusKey = previousFocusKeyRef.current
        if (focusKey) {
          container.querySelector<HTMLElement>(`[data-table-return-focus="${focusKey}"]`)?.focus()
        }
      } else {
        container.scrollTop = 0
      }
    })
  }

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
      <p>Quét mã QR để chọn nhóm, xem thực đơn và gọi món</p>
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

    if (!currentTable || updateTableMutation.isPending || tableMutationInFlightRef.current) return

    if (pendingDisable) return

    const trimmedName = name.trim()

    if (!trimmedName) {
      setFormError('Vui lòng nhập tên bàn.')
      return
    }

    if (capacity <= 0) {
      setFormError('Sức chứa phải lớn hơn 0.')
      return
    }

    tableMutationInFlightRef.current = true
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
    } finally {
      tableMutationInFlightRef.current = false
    }
  }

  const handleStatusChange = async (nextStatus: DiningTableStatus) => {
    if (
      !currentTable ||
      nextStatus === currentTable.status ||
      updateTableMutation.isPending ||
      tableMutationInFlightRef.current
    ) {
      return
    }

    tableMutationInFlightRef.current = true
    try {
      await updateTableMutation.mutateAsync({
        id: currentTable.id,
        body: { status: nextStatus },
      })
      setStatus(nextStatus)
      setPendingDisable(false)
      toast.success(nextStatus === 'ACTIVE' ? 'Đã kích hoạt bàn' : 'Đã ngưng bàn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      tableMutationInFlightRef.current = false
    }
  }

  const handleOpenSession = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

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

  const session = currentTable?.currentSession ?? null
  const qrUrl = currentTable ? getTableLink(currentTable.qrToken) : ''
  const sheetDescription =
    mode === 'config'
      ? 'Thông tin bàn và mã QR gọi món'
      : mode === 'checkout'
        ? 'Thanh toán nhóm'
        : mode === 'move'
          ? 'Chuyển bàn cùng mọi nhóm'
          : session
            ? 'Chi tiết phục vụ'
            : 'Phục vụ bàn'

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          setCopied(false)
          setFormError(null)
          setPendingDisable(false)
        }
        onOpenChange(value)
      }}
    >
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{currentTable?.name ?? 'Bàn'}</SheetTitle>
          <SheetDescription>{sheetDescription}</SheetDescription>
        </SheetHeader>

        {currentTable && mode === 'service' ? (
          <>
            {session ? (
              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      {session.guestDisplayName || currentTable.name}
                    </h3>
                    <span className="rounded-md bg-status-warning-surface px-2 py-0.5 text-xs font-medium text-status-warning">
                      Đang phục vụ
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Mở lúc {formatDateTimeToShortLocaleString(session.openedAt)} · Đã {session.elapsedMinutes} phút
                  </p>
                </div>
                {session.isLongSession ? (
                  <p className="flex items-start gap-1.5 rounded-lg bg-status-warning-surface px-3 py-2 text-xs font-medium text-status-warning">
                    <WarningIcon className="mt-0.5 size-3.5 shrink-0" />
                    Phiên đã vượt ngưỡng cảnh báo, nên kiểm tra và chốt thanh toán cho các nhóm.
                  </p>
                ) : null}
                <div className="space-y-3">
                  <SessionTabsStrip
                    sessionId={session.id}
                    onCheckout={(tabId) => {
                      setCheckoutTabId(tabId)
                      switchMode('checkout')
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    data-table-return-focus="move"
                    className="h-11 w-full gap-1.5"
                    onClick={() => switchMode('move')}
                  >
                    <ArrowsLeftRightIcon className="size-4" />
                    Chuyển bàn
                  </Button>
                </div>
                <Separator className="bg-border/60" />
                <form onSubmit={handleUpdateDisplayName} className="space-y-2">
                  <Label htmlFor="table-session-name" className="text-sm font-medium">
                    Đổi tên hiển thị của phiên
                  </Label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      id="table-session-name"
                      value={displayNameDraft}
                      onChange={(event) => setDisplayNameDraft(event.target.value)}
                      placeholder="Tên hiển thị của phiên"
                      maxLength={50}
                    />
                    <SubmitButton
                      variant="outline"
                      className="h-11 shrink-0"
                      isLoading={updateDisplayNameMutation.isPending}
                    >
                      Lưu tên
                    </SubmitButton>
                  </div>
                </form>
              </div>
            ) : currentTable.status === 'ACTIVE' ? (
              <form onSubmit={handleOpenSession} className="space-y-3 pt-2" noValidate>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Bàn đang trống. Mở phiên thay khách hoặc để khách tự quét mã QR.
                </p>
                <Label htmlFor="table-open-session-name" className="text-sm font-medium">
                  Tên hiển thị khi mở phiên (tuỳ chọn)
                </Label>
                <Input
                  id="table-open-session-name"
                  value={openSessionName}
                  onChange={(event) => setOpenSessionName(event.target.value)}
                  placeholder={`Mặc định: ${currentTable.name}`}
                  maxLength={50}
                />
                <SubmitButton className="h-11 w-full" isLoading={openSessionMutation.isPending}>
                  <UserPlusIcon className="size-4" />
                  Mở phiên
                </SubmitButton>
              </form>
            ) : (
              <p className="rounded-lg border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                Bàn đang tạm ngưng nên không thể mở phiên hoặc quét mã QR.
              </p>
            )}

            <Separator className="bg-border/60" />
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                data-table-return-focus="config"
                className="h-11 w-full justify-start gap-2"
                onClick={() => switchMode('config')}
              >
                <SlidersHorizontalIcon className="size-4" />
                Cấu hình bàn &amp; mã QR
              </Button>
            </div>
          </>
        ) : null}

        {currentTable && mode === 'config' ? (
          <div className="space-y-4 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-11 justify-start gap-1.5 px-3 text-muted-foreground"
              onClick={() => switchMode('service')}
            >
              <ArrowLeftIcon className="size-4" />
              Quay lại phục vụ
            </Button>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
                    onChange={(value) => {
                      const nextStatus = value as DiningTableStatus
                      if (nextStatus === 'INACTIVE') {
                        setPendingDisable(true)
                        return
                      }
                      setPendingDisable(false)
                      void handleStatusChange(nextStatus)
                    }}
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

              {pendingDisable ? (
                <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-sm font-medium text-foreground">Ngưng {currentTable.name}?</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Bàn sẽ chuyển sang tạm ngưng và mã QR không mở được phiên mới.
                  </p>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={() => setPendingDisable(false)}
                      disabled={updateTableMutation.isPending}
                    >
                      Giữ hoạt động
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      className="h-11"
                      onClick={() => void handleStatusChange('INACTIVE')}
                      disabled={updateTableMutation.isPending}
                    >
                      {updateTableMutation.isPending ? 'Đang lưu...' : 'Ngưng bàn'}
                    </Button>
                  </div>
                </div>
              ) : null}

              {formError ? (
                <Alert variant="destructive">
                  <WarningCircleIcon />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}
              <SubmitButton
                className="!mt-2 w-full"
                isLoading={updateTableMutation.isPending}
                disabled={pendingDisable}
              >
                Lưu thay đổi
              </SubmitButton>
            </form>

            <Separator className="bg-border/60" />

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <QrCodeIcon className="size-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-foreground">Mã QR gọi món</h3>
              </div>
              <div className="space-y-4 rounded-lg border border-border/60 bg-muted/25 p-4">
                <div className="flex justify-center">
                  <QRCodeTable token={currentTable.qrToken} tableName={currentTable.name} width={220} />
                </div>
                <Separator className="bg-border/60" />
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">URL gọi món của bàn</Label>
                  <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-2">
                    <code className="flex-1 text-xs leading-relaxed break-all font-mono text-foreground/80 select-all">
                      {qrUrl}
                    </code>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                        aria-label="Sao chép URL gọi món"
                      >
                        {copied ? (
                          <CheckIcon className="size-4 text-status-success" />
                        ) : (
                          <CopyIcon className="size-4" />
                        )}
                      </button>
                      <Link
                        href={qrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                        aria-label="Mở URL gọi món trong tab mới"
                      >
                        <ArrowSquareOutIcon className="size-4" />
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
                  <PrinterIcon className="size-4" />
                  In mã QR
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {currentTable && mode === 'checkout' && session ? (
          <div className="pt-2">
            {checkoutTabId ? (
              <CheckoutSessionPanel
                tabId={checkoutTabId}
                onClose={() => switchMode('service')}
                closeLabel="Quay lại phục vụ"
              />
            ) : (
              <p className="rounded-lg border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                Hãy chọn một nhóm đang mở để thanh toán.
              </p>
            )}
          </div>
        ) : null}

        {currentTable && mode === 'move' ? (
          <div className="pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mb-2 h-11 justify-start gap-1.5 px-3 text-muted-foreground"
              onClick={() => switchMode('service')}
            >
              <ArrowLeftIcon className="size-4" />
              Quay lại phục vụ
            </Button>
            <MoveTableStep
              table={currentTable}
              onBack={() => switchMode('service')}
              onMoved={() => onOpenChange(false)}
            />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
