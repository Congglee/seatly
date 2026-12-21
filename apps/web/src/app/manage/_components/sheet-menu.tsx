import Menu from '@/app/manage/_components/menu'
import Logo from '@/components/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { MenuIcon } from 'lucide-react'
import Link from 'next/link'

export default function SheetMenu() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon-lg" className="md:hidden [&_svg]:size-5">
          <MenuIcon />
          <span className="sr-only">Mở menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex h-full flex-col px-3 sm:w-72">
        <SheetHeader className="shrink-0">
          <SheetTitle className="sr-only">Menu quản lý</SheetTitle>
          <Button className="flex shrink-0 items-center justify-center pt-1 pb-2 [&_svg]:size-8" variant="link" asChild>
            <Link href="/">
              <Logo />
            </Link>
          </Button>
        </SheetHeader>
        <Menu sidebarOpen />
      </SheetContent>
    </Sheet>
  )
}
