import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useCreateBillTabMutation, useRenameBillTabMutation } from '@/queries/use-tables'
import type { BillTabSummaryType } from '@seatly/shared'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

interface UseSessionTabManagementParams {
  sessionId: string
}

export const useSessionTabManagement = ({ sessionId }: UseSessionTabManagementParams) => {
  const createMutation = useCreateBillTabMutation()
  const renameMutation = useRenameBillTabMutation()
  const [adding, setAdding] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [editingTabId, setEditingTabId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const isBusy = createMutation.isPending || renameMutation.isPending

  const openAddForm = () => {
    setEditingTabId(null)
    setEditLabel('')
    setFormError(null)
    setAdding(true)
  }

  const closeAddForm = () => {
    setAdding(false)
    setNewLabel('')
    setFormError(null)
  }

  const handleCreate = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()

    if (isBusy) return

    setFormError(null)

    try {
      const trimmed = newLabel.trim()
      const created = await createMutation.mutateAsync({
        sessionId,
        body: trimmed ? { label: trimmed } : {},
      })
      toast.success(`Đã thêm ${created.label}`)
      closeAddForm()
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    }
  }

  const startRename = (tab: Pick<BillTabSummaryType, 'id' | 'label'>) => {
    setAdding(false)
    setNewLabel('')
    setFormError(null)
    setEditingTabId(tab.id)
    setEditLabel(tab.label)
  }

  const closeRenameForm = () => {
    setEditingTabId(null)
    setEditLabel('')
    setFormError(null)
  }

  const handleRename = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()

    if (!editingTabId || isBusy) return

    const trimmed = editLabel.trim()

    if (!trimmed) {
      setFormError('Vui lòng nhập tên nhóm.')
      return
    }

    setFormError(null)

    try {
      const updated = await renameMutation.mutateAsync({
        tabId: editingTabId,
        body: { label: trimmed },
      })
      toast.success(`Đã đổi tên nhóm thành ${updated.label}`)
      closeRenameForm()
    } catch (error) {
      setFormError(getApiErrorMessage(error))
    }
  }

  return {
    adding,
    newLabel,
    setNewLabel,
    editingTabId,
    editLabel,
    setEditLabel,
    formError,
    isBusy,
    createPending: createMutation.isPending,
    renamePending: renameMutation.isPending,
    openAddForm,
    closeAddForm,
    handleCreate,
    startRename,
    closeRenameForm,
    handleRename,
  }
}
