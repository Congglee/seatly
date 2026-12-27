import SubmitButton from '@/components/submit-button'
import TabStatusBadge from '@/app/manage/_components/tab-status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useSessionTabManagement } from '@/hooks/use-session-tab-management'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useStaffSessionQuery } from '@/queries/use-tables'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useId } from 'react'

interface SessionTabsStripProps {
  sessionId: string
  onCheckout?: (tabId: string) => void
}

export default function SessionTabsStrip({ sessionId, onCheckout }: SessionTabsStripProps) {
  const idPrefix = useId()
  const addInputId = `${idPrefix}-add-tab-label`
  const renameInputId = `${idPrefix}-rename-tab-label`
  const sessionQuery = useStaffSessionQuery(sessionId)
  const session = sessionQuery.data
  const openTabs = session?.tabs.filter((tab) => tab.status === 'OPEN') ?? []
  const maxNumber = session?.tabs.reduce((max, tab) => Math.max(max, tab.number), 0) ?? 0
  const {
    adding,
    newLabel,
    setNewLabel,
    editingTabId,
    editLabel,
    setEditLabel,
    formError,
    isBusy,
    createPending,
    renamePending,
    openAddForm,
    closeAddForm,
    handleCreate,
    startRename,
    closeRenameForm,
    handleRename,
  } = useSessionTabManagement({ sessionId })

  if (sessionQuery.isLoading) {
    return (
      <Card className="shadow-none" role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">Đang tải danh sách nhóm thanh toán...</span>
        <CardContent className="space-y-2 p-4" aria-hidden="true">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (sessionQuery.isError || !session) {
    return (
      <Card className="border-destructive/30 shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4" role="alert">
          <p className="flex items-start gap-2 text-sm text-destructive">
            <WarningCircleIcon className="mt-0.5 size-4 shrink-0" />
            <span>Không thể tải nhóm thanh toán: {getApiErrorMessage(sessionQuery.error)}</span>
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 gap-1.5"
            disabled={sessionQuery.isFetching}
            onClick={() => void sessionQuery.refetch()}
          >
            <ArrowsClockwiseIcon className="size-4" />
            Thử lại
          </Button>
        </CardContent>
      </Card>
    )
  }

  const isSessionOpen = session.status === 'OPEN'

  return (
    <Card className="shadow-none">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">Nhóm thanh toán</p>
            <p className="text-xs text-muted-foreground">
              {session.table.name} · {openTabs.length} nhóm đang mở
            </p>
          </div>
          {isSessionOpen ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 gap-1.5"
              disabled={isBusy || adding}
              onClick={openAddForm}
            >
              <PlusIcon className="size-4" />
              Thêm nhóm
            </Button>
          ) : null}
        </div>

        {adding ? (
          <form
            onSubmit={(event) => void handleCreate(event)}
            className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3"
          >
            <label htmlFor={addInputId} className="text-xs font-medium text-muted-foreground">
              Tên nhóm mới (tuỳ chọn)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id={addInputId}
                value={newLabel}
                onChange={(event) => setNewLabel(event.target.value)}
                placeholder={`Mặc định: Nhóm ${maxNumber + 1}`}
                maxLength={50}
                disabled={isBusy}
                autoFocus
                className="h-11"
              />
              <div className="flex shrink-0 gap-2">
                <SubmitButton className="h-11" isLoading={createPending} disabled={isBusy}>
                  Tạo nhóm
                </SubmitButton>
                <Button type="button" variant="outline" className="h-11" disabled={isBusy} onClick={closeAddForm}>
                  Huỷ
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {editingTabId ? (
          <form
            onSubmit={(event) => void handleRename(event)}
            className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3"
          >
            <label htmlFor={renameInputId} className="text-xs font-medium text-muted-foreground">
              Đổi tên nhóm
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                id={renameInputId}
                value={editLabel}
                onChange={(event) => setEditLabel(event.target.value)}
                placeholder="Tên nhóm"
                maxLength={50}
                disabled={isBusy}
                autoFocus
                className="h-11"
              />
              <div className="flex shrink-0 gap-2">
                <SubmitButton className="h-11" isLoading={renamePending} disabled={isBusy}>
                  Lưu tên
                </SubmitButton>
                <Button type="button" variant="outline" className="h-11" disabled={isBusy} onClick={closeRenameForm}>
                  Huỷ
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {formError ? (
          <p className="text-xs font-medium text-destructive" role="alert">
            {formError}
          </p>
        ) : null}

        {openTabs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            Chưa có nhóm nào đang mở.
          </p>
        ) : (
          <div className="space-y-2">
            {openTabs.map((tab) => (
              <div
                key={tab.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold wrap-anywhere text-foreground">{tab.label}</span>
                    <TabStatusBadge tab={tab} />
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {tab.unpaidItemCount > 0 ? `${tab.unpaidItemCount} món chưa thanh toán` : 'Chưa có món'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onCheckout ? (
                    <Button
                      type="button"
                      size="sm"
                      className="h-11 gap-1.5"
                      disabled={isBusy}
                      onClick={() => onCheckout(tab.id)}
                    >
                      <ReceiptIcon className="size-3.5" />
                      Thanh toán
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-11"
                    disabled={isBusy}
                    onClick={() => startRename(tab)}
                  >
                    Đổi tên
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
