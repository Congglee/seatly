'use client'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { ReactNode } from 'react'

interface ResponsiveModalProps {
  children: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
}

export default function ResponsiveModal({ open, children, onOpenChange, title, description }: ResponsiveModalProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pr-10 text-left">
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            {description ? (
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </DialogDescription>
            ) : null}
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="px-6 pt-2 pb-3 text-left">
          <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
          {description ? (
            <DrawerDescription className="text-sm leading-relaxed text-muted-foreground">
              {description}
            </DrawerDescription>
          ) : null}
        </DrawerHeader>
        <div className="hide-scrollbar max-h-[70vh] overflow-y-auto px-6 pb-6">{children}</div>
      </DrawerContent>
    </Drawer>
  )
}
