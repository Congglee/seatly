import Combobox from '@/components/combobox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useMoveSessionTableMutation, useTablesQuery } from '@/queries/use-tables'
import type { StaffTableType } from '@seatly/shared'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

interface MoveTableDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: StaffTableType | null
  onMoved: () => void
}

export default function MoveTableDialog({ open, onOpenChange, table, onMoved }: MoveTableDialogProps) {
  const tablesQuery = useTablesQuery()
  const moveMutation = useMoveSessionTableMutation()
  const [targetTableId, setTargetTableId] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const session = table?.currentSession ?? null
  const options = useMemo(
    () =>
      [...(tablesQuery.data ?? [])]
        .filter((item) => item.id !== table?.id && item.status === 'ACTIVE' && item.currentSession === null)
        .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }))
        .map((item) => ({ label: item.name, value: item.id })),
    [table?.id, tablesQuery.data],
  )

  useEffect(() => {
    if (!open) return

    setTargetTableId('')
    setErrorMessage(null)
  }, [open, table?.id])

  if (!table || !session) return null

  const targetTable = tablesQuery.data?.find((item) => item.id === targetTableId) ?? null
  const tablesErrorMessage = tablesQuery.isError ? getApiErrorMessage(tablesQuery.error) : null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (moveMutation.isPending) return

    if (!targetTableId) {
      setErrorMessage('Vui lòng chọn bàn đích.')
      return
    }

    setErrorMessage(null)

    try {
      await moveMutation.mutateAsync({
        id: session.id,
        body: { tableId: targetTableId },
      })
      toast.success(`Đã chuyển phiên sang ${targetTable?.name ?? 'bàn mới'}`)
      onMoved()
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) setErrorMessage(null)
        onOpenChange(value)
      }}
    >
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <DialogHeader className="text-left">
            <DialogTitle>Chuyển bàn</DialogTitle>
            <DialogDescription>
              Chuyển phiên {session.guestDisplayName || table.name} từ {table.name} sang bàn đang trống. Món, lịch sử và
              thanh toán của phiên được giữ nguyên.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="move-table-target">Bàn đích</Label>
            <Combobox
              id="move-table-target"
              value={targetTableId}
              options={options}
              onChange={(value) => {
                setTargetTableId(value)
                setErrorMessage(null)
              }}
              placeholder={
                tablesQuery.isLoading
                  ? 'Đang tải danh sách bàn...'
                  : tablesErrorMessage
                    ? 'Không thể tải danh sách bàn'
                    : options.length > 0
                      ? 'Chọn bàn đang trống'
                      : 'Không có bàn trống khả dụng'
              }
              emptyText="Không có bàn trống khả dụng"
              disabled={moveMutation.isPending || tablesQuery.isLoading || Boolean(tablesErrorMessage)}
              hasSearchCombobox
              searchPlaceholder="Tìm bàn..."
            />
            {tablesErrorMessage ? (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{tablesErrorMessage}</AlertDescription>
              </Alert>
            ) : errorMessage ? (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Chỉ hiển thị các bàn đang hoạt động và chưa có phiên mở.
              </p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => onOpenChange(false)}
              disabled={moveMutation.isPending}
            >
              Quay lại
            </Button>
            <Button
              type="submit"
              className="h-11"
              disabled={moveMutation.isPending || options.length === 0 || Boolean(tablesErrorMessage)}
            >
              {moveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Xác nhận chuyển bàn
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
