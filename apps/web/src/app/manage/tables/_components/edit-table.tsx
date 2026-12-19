'use client'

import Combobox from '@/components/combobox'
import QRCodeTable from '@/components/qrcode-table'
import SubmitButton from '@/components/submit-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { StaffRole } from '@/constants/auth'
import { tableStatusOptions } from '@/constants/options'
import { useConfirm } from '@/hooks/use-confirm'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { getTableLink } from '@/lib/utils/table-link'
import { escapeHtml } from '@/lib/utils/text'
import { useAuth } from '@/providers/auth-provider'
import { useAbandonSessionMutation } from '@/queries/use-checkout'
import {
  useOpenStaffSessionMutation,
  useTablesQuery,
  useUpdateSessionDisplayNameMutation,
  useUpdateTableMutation,
} from '@/queries/use-tables'
import type { DiningTableStatus, StaffTableType } from '@seatly/shared'
import { AlertTriangle, Check, Copy, ExternalLink, Loader2, Printer, QrCode, UserPlus, XCircle } from 'lucide-react'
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
  const isOwner = profile.role === StaffRole.OWNER
  const tablesQuery = useTablesQuery()
  const updateTableMutation = useUpdateTableMutation()
  const openSessionMutation = useOpenStaffSessionMutation()
  const updateDisplayNameMutation = useUpdateSessionDisplayNameMutation()
  const abandonSessionMutation = useAbandonSessionMutation()
  const [ConfirmationDialog, confirm] = useConfirm(
    'Ngưng bàn',
    'Bàn đang hoạt động sẽ bị chuyển sang trạng thái tạm ngưng và mã QR sẽ không mở được phiên mới. Bạn có chắc không?',
    'destructive',
  )
  const [CloseSessionDialog, confirmCloseSession] = useConfirm(
    'Đóng phiên không thu tiền',
    'Phiên sẽ đóng với lý do khách bỏ về và không ghi nhận doanh thu. Bạn có chắc muốn đóng phiên này?',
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
  const loadedTableIdRef = useRef<string | null>(null)
  const loadedSessionKeyRef = useRef<string | null>(null)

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

  const handleAbandonSession = async () => {
    if (!currentTable?.currentSession || abandonSessionMutation.isPending) return
    if (!(await confirmCloseSession())) return

    try {
      await abandonSessionMutation.mutateAsync(currentTable.currentSession.id)
      toast.success('Đã đóng phiên')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const session = currentTable?.currentSession ?? null
  const qrUrl = currentTable ? getTableLink(currentTable.qrToken) : ''

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          setCopied(false)
          setFormError(null)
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
                <p className="text-sm font-medium text-destructive" role="alert">
                  {formError}
                </p>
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
                  <span className="text-xs font-medium tracking-wider text-muted-foreground">URL gọi món của bàn</span>
                  <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-2.5">
                    <code className="flex-1 text-xs leading-relaxed break-all font-mono text-foreground/80 select-all">
                      {qrUrl}
                    </code>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                        aria-label="Sao chép URL"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <Link
                        href={qrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground active:scale-95"
                        aria-label="Mở URL trong tab mới"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
                <Button type="button" variant="outline" className="w-full gap-1.5" onClick={() => void handlePrintQr()}>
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
                  <form onSubmit={handleUpdateDisplayName} className="flex items-center gap-2">
                    <Input
                      value={displayNameDraft}
                      onChange={(event) => setDisplayNameDraft(event.target.value)}
                      placeholder="Tên hiển thị của phiên"
                      maxLength={50}
                      aria-label="Tên hiển thị của phiên"
                    />
                    <SubmitButton
                      variant="outline"
                      className="shrink-0"
                      isLoading={updateDisplayNameMutation.isPending}
                    >
                      Lưu tên
                    </SubmitButton>
                  </form>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={abandonSessionMutation.isPending}
                    onClick={() => void handleAbandonSession()}
                  >
                    {abandonSessionMutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <XCircle className="size-3.5" />
                    )}
                    Đóng phiên không thu tiền
                  </Button>
                </div>
              ) : currentTable.status === 'ACTIVE' ? (
                <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
                  <p className="text-xs text-muted-foreground">
                    Bàn đang trống. Bạn có thể mở phiên thay khách hoặc để khách tự quét mã QR.
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      value={openSessionName}
                      onChange={(event) => setOpenSessionName(event.target.value)}
                      placeholder={`Tên hiển thị (mặc định: ${currentTable.name})`}
                      maxLength={50}
                      aria-label="Tên hiển thị khi mở phiên"
                    />
                    <SubmitButton
                      variant="outline"
                      className="shrink-0"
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
        <CloseSessionDialog />
      </SheetContent>
    </Sheet>
  )
}
