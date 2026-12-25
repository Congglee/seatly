'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  useCreateMenuOptionMutation,
  useDeleteMenuOptionMutation,
  useUpdateMenuOptionMutation,
} from '@/queries/use-menu'
import type { MenuOptionType } from '@seatly/shared'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

interface DishOptionsEditorProps {
  itemId: string
  options: MenuOptionType[]
}

export default function DishOptionsEditor({ itemId, options }: DishOptionsEditorProps) {
  const createOptionMutation = useCreateMenuOptionMutation()
  const updateOptionMutation = useUpdateMenuOptionMutation()
  const deleteOptionMutation = useDeleteMenuOptionMutation()
  const [newOptionName, setNewOptionName] = useState('')
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})
  const [pendingDelete, setPendingDelete] = useState<MenuOptionType | null>(null)
  const deleteButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const deleteInFlightRef = useRef(false)

  useEffect(() => {
    setDraftNames(Object.fromEntries(options.map((option) => [option.id, option.name])))
  }, [options])

  useEffect(() => {
    if (pendingDelete && !options.some((option) => option.id === pendingDelete.id)) {
      setPendingDelete(null)
    }
  }, [options, pendingDelete])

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

  const confirmDeleteOption = async () => {
    if (!pendingDelete || deleteOptionMutation.isPending || deleteInFlightRef.current) return

    deleteInFlightRef.current = true
    try {
      await deleteOptionMutation.mutateAsync(pendingDelete.id)
      toast.success('Đã xoá tuỳ chọn')
      setPendingDelete(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      deleteInFlightRef.current = false
    }
  }

  const cancelDeleteOption = () => {
    const optionId = pendingDelete?.id
    setPendingDelete(null)
    if (optionId) {
      window.requestAnimationFrame(() => deleteButtonRefs.current[optionId]?.focus())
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
            <div key={option.id} className="space-y-2">
              <div className="flex items-center gap-2">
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
                  ref={(element) => {
                    deleteButtonRefs.current[option.id] = element
                  }}
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  disabled={deleteOptionMutation.isPending}
                  onClick={() => setPendingDelete(option)}
                  aria-label={`Xoá tuỳ chọn ${option.name}`}
                >
                  <TrashIcon className="size-4" />
                </Button>
              </div>
              {pendingDelete?.id === option.id ? (
                <div className="flex flex-col gap-2 rounded-lg bg-destructive/5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-relaxed text-foreground">
                    Xoá tuỳ chọn “{option.name}”? Tuỳ chọn sẽ bị xoá khỏi món nếu chưa được sử dụng trong đơn.
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10"
                      onClick={cancelDeleteOption}
                      disabled={deleteOptionMutation.isPending}
                      autoFocus
                    >
                      Giữ lại
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-10"
                      onClick={() => void confirmDeleteOption()}
                      disabled={deleteOptionMutation.isPending}
                    >
                      {deleteOptionMutation.isPending ? 'Đang xoá...' : 'Xoá tuỳ chọn'}
                    </Button>
                  </div>
                </div>
              ) : null}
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
          <PlusIcon className="size-4" />
          Thêm
        </Button>
      </div>
    </div>
  )
}
