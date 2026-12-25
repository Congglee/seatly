'use client'

import SubmitButton from '@/components/submit-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  useCreateMenuCategoryMutation,
  useDeleteMenuCategoryMutation,
  useMenuCategoriesQuery,
  useUpdateMenuCategoryMutation,
} from '@/queries/use-menu'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

interface CategoryManagerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function CategoryManager({ open, onOpenChange }: CategoryManagerProps) {
  const categoriesQuery = useMenuCategoriesQuery()
  const createMutation = useCreateMenuCategoryMutation()
  const updateMutation = useUpdateMenuCategoryMutation()
  const deleteMutation = useDeleteMenuCategoryMutation()
  const [newName, setNewName] = useState('')
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const deleteButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const deleteInFlightRef = useRef(false)

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])

  useEffect(() => {
    if (!open) return
    setDraftNames(Object.fromEntries(categories.map((category) => [category.id, category.name])))
  }, [categories, open])

  useEffect(() => {
    if (!open) setPendingDelete(null)
  }, [open])

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const name = newName.trim()

    if (!name) {
      toast.error('Vui lòng nhập tên danh mục.')
      return
    }

    try {
      await createMutation.mutateAsync({ name })
      setNewName('')
      toast.success('Đã thêm danh mục')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  const handleRename = async (id: string, originalName: string) => {
    const draftName = (draftNames[id] ?? originalName).trim()

    if (!draftName || draftName === originalName) {
      setDraftNames((current) => ({ ...current, [id]: originalName }))
      return
    }

    try {
      await updateMutation.mutateAsync({ id, body: { name: draftName } })
      toast.success('Đã cập nhật danh mục')
    } catch (error) {
      setDraftNames((current) => ({ ...current, [id]: originalName }))
      toast.error(getApiErrorMessage(error))
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete || deleteMutation.isPending || deleteInFlightRef.current) return

    deleteInFlightRef.current = true
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      toast.success('Đã xoá danh mục')
      setPendingDelete(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      deleteInFlightRef.current = false
    }
  }

  const cancelDelete = () => {
    const categoryId = pendingDelete?.id
    setPendingDelete(null)
    if (categoryId) {
      window.requestAnimationFrame(() => deleteButtonRefs.current[categoryId]?.focus())
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Quản lý danh mục</SheetTitle>
          <SheetDescription>Thêm, đổi tên hoặc xoá danh mục trống trong thực đơn.</SheetDescription>
        </SheetHeader>
        <form onSubmit={handleCreate} className="flex items-center gap-2 pt-4">
          <Input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="Ví dụ: Tráng miệng"
            maxLength={80}
            aria-label="Tên danh mục mới"
            className="h-11"
          />
          <SubmitButton isLoading={createMutation.isPending} className="h-11 shrink-0">
            <PlusIcon className="size-4" />
            Thêm
          </SubmitButton>
        </form>
        <div className="space-y-2">
          {categories.map((category) => (
            <div key={category.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  value={draftNames[category.id] ?? category.name}
                  onChange={(event) =>
                    setDraftNames((current) => ({
                      ...current,
                      [category.id]: event.target.value,
                    }))
                  }
                  onBlur={() => {
                    void handleRename(category.id, category.name)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void handleRename(category.id, category.name)
                    }
                  }}
                  maxLength={80}
                  aria-label={`Tên danh mục ${category.name}`}
                  className="h-11"
                />
                <span className="w-16 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {category.itemCount} món
                </span>
                <Button
                  ref={(element) => {
                    deleteButtonRefs.current[category.id] = element
                  }}
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-40"
                  disabled={category.itemCount > 0 || deleteMutation.isPending}
                  title={category.itemCount > 0 ? 'Không thể xoá danh mục đang có món' : 'Xoá danh mục'}
                  onClick={() => setPendingDelete({ id: category.id, name: category.name })}
                  aria-label={
                    category.itemCount > 0
                      ? `Không thể xoá danh mục ${category.name} vì đang có món`
                      : `Xoá danh mục ${category.name}`
                  }
                >
                  <TrashIcon className="size-4" />
                </Button>
              </div>
              {pendingDelete?.id === category.id ? (
                <div className="flex flex-col gap-2 rounded-lg bg-destructive/5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-relaxed text-foreground">
                    Xoá danh mục “{category.name}”? Danh mục trống sẽ bị xoá vĩnh viễn.
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10"
                      onClick={cancelDelete}
                      disabled={deleteMutation.isPending}
                      autoFocus
                    >
                      Giữ lại
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-10"
                      onClick={() => void confirmDelete()}
                      disabled={deleteMutation.isPending}
                    >
                      {deleteMutation.isPending ? 'Đang xoá...' : 'Xoá danh mục'}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          {categories.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Chưa có danh mục nào.</p> : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
