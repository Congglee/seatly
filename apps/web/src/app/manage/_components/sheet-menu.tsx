'use client'

import Menu from '@/app/manage/_components/menu'
import Logo from '@/components/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import Link from 'next/link'
import { useState } from 'react'

export default function SheetMenu() {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon-lg" className="md:hidden [&_svg]:size-5" aria-label="Mở menu">
          <ListIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex h-full flex-col px-3 sm:w-72">
        <SheetHeader className="shrink-0">
          <SheetTitle className="sr-only">Menu quản lý</SheetTitle>
          <Button className="flex shrink-0 items-center justify-center pt-1 pb-2 [&_svg]:size-8" variant="link" asChild>
            <Link href="/" onClick={() => setOpen(false)}>
              <Logo />
            </Link>
          </Button>
        </SheetHeader>
        <Menu sidebarOpen onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}
