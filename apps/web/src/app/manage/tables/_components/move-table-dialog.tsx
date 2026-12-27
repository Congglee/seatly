import Combobox from '@/components/combobox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useMoveSessionTableMutation, useTablesQuery } from '@/queries/use-tables'
import type { StaffTableType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

interface MoveTableStepProps {
  table: StaffTableType
  onBack: () => void
  onMoved: () => void
}

export default function MoveTableStep({ table, onBack, onMoved }: MoveTableStepProps) {
  const tablesQuery = useTablesQuery()
  const moveMutation = useMoveSessionTableMutation()
  const [targetTableId, setTargetTableId] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const session = table.currentSession
  const options = useMemo(
    () =>
      [...(tablesQuery.data ?? [])]
        .filter((item) => item.id !== table.id && item.status === 'ACTIVE' && item.currentSession === null)
        .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }))
        .map((item) => ({ label: item.name, value: item.id })),
    [table.id, tablesQuery.data],
  )

  useEffect(() => {
    setTargetTableId('')
    setErrorMessage(null)
  }, [table.id])

  if (!session) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Bàn này không còn phiên đang mở để chuyển.</p>
        <Button type="button" variant="outline" className="h-11" onClick={onBack}>
          Quay lại
        </Button>
      </div>
    )
  }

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
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Chuyển phiên {session.guestDisplayName || table.name} từ {table.name} sang bàn đang trống. Toàn bộ nhóm thanh
        toán, món, lịch sử và QR của phiên được giữ nguyên.
      </p>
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
            <WarningCircleIcon />
            <AlertDescription>{tablesErrorMessage}</AlertDescription>
          </Alert>
        ) : errorMessage ? (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Chỉ hiển thị các bàn đang hoạt động và chưa có phiên mở.
          </p>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11" onClick={onBack} disabled={moveMutation.isPending}>
          Quay lại
        </Button>
        <Button
          type="submit"
          className="h-11"
          disabled={moveMutation.isPending || options.length === 0 || Boolean(tablesErrorMessage)}
        >
          {moveMutation.isPending ? <CircleNotchIcon className="size-4 animate-spin" /> : null}
          Xác nhận chuyển bàn
        </Button>
      </div>
    </form>
  )
}
