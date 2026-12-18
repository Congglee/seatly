'use client'

import { useState, type ReactElement } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import ResponsiveModal from '@/components/responsive-modal'
import type { ComponentProps } from 'react'

type ButtonVariant = ComponentProps<typeof Button>['variant']

export const useConfirm = (
  title: string,
  message: string,
  variant: ButtonVariant = 'default',
): [() => ReactElement, () => Promise<unknown>] => {
  const [promise, setPromise] = useState<{ resolve: (value: boolean) => void } | null>(null)

  const confirm = () => {
    return new Promise((resolve) => {
      setPromise({ resolve })
    })
  }

  const handleClose = () => {
    setPromise(null)
  }

  const handleConfirm = () => {
    promise?.resolve(true)
    handleClose()
  }

  const handleCancel = () => {
    promise?.resolve(false)
    handleClose()
  }

  const ConfirmationDialog = () => (
    <ResponsiveModal open={promise !== null} onOpenChange={handleClose}>
      <Card className="h-full w-full border-none shadow-none">
        <CardContent className="pt-6">
          <CardHeader className="p-0">
            <CardTitle className="text-lg">{title}</CardTitle>
            <CardDescription>{message}</CardDescription>
          </CardHeader>
          <div className="mt-4 flex w-full flex-col items-center justify-end gap-x-2 gap-y-2 lg:flex-row">
            <Button onClick={handleCancel} variant="outline" className="w-full lg:w-auto">
              Hủy
            </Button>
            <Button onClick={handleConfirm} variant={variant} className="w-full lg:w-auto">
              Xác nhận
            </Button>
          </div>
        </CardContent>
      </Card>
    </ResponsiveModal>
  )

  return [ConfirmationDialog, confirm]
}
