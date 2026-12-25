'use client'

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import ResponsiveModal from '@/components/responsive-modal'
import type { ComponentProps } from 'react'

type ButtonVariant = ComponentProps<typeof Button>['variant']

export interface ConfirmOptions {
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  variant?: ButtonVariant
}

export const useConfirm = (
  defaultOptions: ConfirmOptions,
): [() => ReactElement, (overrides?: Partial<ConfirmOptions>) => Promise<boolean>] => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const lastOptionsRef = useRef<ConfirmOptions>(defaultOptions)
  const resolveRef = useRef<((value: boolean) => void) | null>(null)

  useEffect(() => {
    return () => {
      resolveRef.current?.(false)
      resolveRef.current = null
    }
  }, [])

  const settle = (value: boolean) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    if (resolve) resolve(value)
    setOptions(null)
  }

  const confirm = (overrides?: Partial<ConfirmOptions>) => {
    return new Promise<boolean>((resolve) => {
      resolveRef.current?.(false)
      resolveRef.current = resolve
      const nextOptions = { ...defaultOptions, ...overrides }
      lastOptionsRef.current = nextOptions
      setOptions(nextOptions)
    })
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) settle(false)
  }

  const activeOptions = options ?? lastOptionsRef.current
  const confirmVariant = activeOptions.variant ?? 'default'

  const ConfirmationDialog = () => (
    <ResponsiveModal
      open={options !== null}
      onOpenChange={handleOpenChange}
      title={activeOptions.title}
      description={activeOptions.description}
    >
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          onClick={() => settle(false)}
          variant="outline"
          className="h-auto min-h-11 w-full py-2 whitespace-normal sm:w-auto"
        >
          {activeOptions.cancelLabel ?? 'Hủy'}
        </Button>
        <Button
          type="button"
          onClick={() => settle(true)}
          variant={confirmVariant}
          className="h-auto min-h-11 w-full py-2 whitespace-normal sm:w-auto"
        >
          {activeOptions.confirmLabel ?? 'Xác nhận'}
        </Button>
      </div>
    </ResponsiveModal>
  )

  return [ConfirmationDialog, confirm]
}
