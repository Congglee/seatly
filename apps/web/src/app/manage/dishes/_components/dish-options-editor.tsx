'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useConfirm } from '@/hooks/use-confirm'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  useCreateMenuOptionMutation,
  useDeleteMenuOptionMutation,
  useUpdateMenuOptionMutation,
} from '@/queries/use-menu'
import type { MenuOptionType } from '@seatly/shared'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

interface DishOptionsEditorProps {
  itemId: string
  options: MenuOptionType[]
}

export default function DishOptionsEditor({ itemId, options }: DishOptionsEditorProps) {
  const createOptionMutation = useCreateMenuOptionMutation()
  const updateOptionMutation = useUpdateMenuOptionMutation()
  const deleteOptionMutation = useDeleteMenuOptionMutation()
  const [ConfirmationDialog, confirm] = useConfirm(
    'Xoá tuỳ chọn',
    'Tuỳ chọn này sẽ bị xoá khỏi món nếu chưa được sử dụng trong đơn. Bạn có chắc không?',
    'destructive',
  )
  const [newOptionName, setNewOptionName] = useState('')
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})

  useEffect(() => {
    setDraftNames(Object.fromEntries(options.map((option) => [option.id, option.name])))
  }, [options])

  const handleAddOption = async () => {
    const name = newOptionName.trim()

    if (!name) {
      toast.error('Vui lòng nhập tên tuỳ chọn.')
      return
    }

    try {
      await createOptionMutation.mutateAsync({ itemId, body: { name } })
      setNewOptionName('')
      toast.success('Đã thêm tuỳ chọn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleRenameOption = async (option: MenuOptionType) => {
    const draftName = (draftNames[option.id] ?? option.name).trim()

    if (!draftName || draftName === option.name) {
      setDraftNames((current) => ({ ...current, [option.id]: option.name }))
      return
    }

    try {
      await updateOptionMutation.mutateAsync({ id: option.id, body: { name: draftName } })
      toast.success('Đã cập nhật tuỳ chọn')
    } catch (error) {
      setDraftNames((current) => ({ ...current, [option.id]: option.name }))
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleToggleOption = async (option: MenuOptionType, isActive: boolean) => {
    try {
      await updateOptionMutation.mutateAsync({ id: option.id, body: { isActive } })
      toast.success(isActive ? 'Đã bật tuỳ chọn' : 'Đã tắt tuỳ chọn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleDeleteOption = async (option: MenuOptionType) => {
    const confirmed = await confirm()

    if (!confirmed) {
      return
    }

    try {
      await deleteOptionMutation.mutateAsync(option.id)
      toast.success('Đã xoá tuỳ chọn')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
      <div className="space-y-1">
        <Label className="text-sm font-medium">Tuỳ chọn phẳng của món</Label>
        <p className="text-xs text-muted-foreground">
          Khách có thể chọn nhiều tuỳ chọn; tuỳ chọn không thay đổi giá món.
        </p>
      </div>
      {options.length > 0 ? (
        <div className="space-y-2">
          {options.map((option) => (
            <div key={option.id} className="flex items-center gap-2">
              <Input
                value={draftNames[option.id] ?? option.name}
                onChange={(event) =>
                  setDraftNames((current) => ({
                    ...current,
                    [option.id]: event.target.value,
                  }))
                }
                onBlur={() => {
                  void handleRenameOption(option)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void handleRenameOption(option)
                  }
                }}
                maxLength={80}
                aria-label={`Tên tuỳ chọn ${option.name}`}
              />
              <Switch
                checked={option.isActive}
                onCheckedChange={(checked) => {
                  void handleToggleOption(option, checked)
                }}
                aria-label={`Bật tuỳ chọn ${option.name}`}
                size="sm"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  void handleDeleteOption(option)
                }}
                aria-label={`Xoá tuỳ chọn ${option.name}`}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Món này chưa có tuỳ chọn.</p>
      )}
      <div className="flex items-center gap-2 pt-1">
        <Input
          value={newOptionName}
          onChange={(event) => setNewOptionName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              void handleAddOption()
            }
          }}
          placeholder="Ví dụ: Ít cay"
          maxLength={80}
          aria-label="Tên tuỳ chọn mới"
          className="h-11"
        />
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0"
          disabled={createOptionMutation.isPending}
          onClick={() => void handleAddOption()}
        >
          <Plus className="size-4" />
          Thêm
        </Button>
      </div>
      <ConfirmationDialog />
    </div>
  )
}
