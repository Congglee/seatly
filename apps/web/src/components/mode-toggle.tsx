'use client'

import { DesktopIcon } from '@phosphor-icons/react/dist/csr/Desktop'
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon'
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export default function ModeToggle() {
  const { setTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-lg">
          <SunIcon className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <MoonIcon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Đổi giao diện</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="min-h-11 gap-2 whitespace-nowrap" onClick={() => setTheme('light')}>
          <SunIcon className="size-4" weight="regular" aria-hidden="true" />
          Sáng
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2 whitespace-nowrap" onClick={() => setTheme('dark')}>
          <MoonIcon className="size-4" weight="regular" aria-hidden="true" />
          Tối
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2 whitespace-nowrap" onClick={() => setTheme('system')}>
          <DesktopIcon className="size-4" weight="regular" aria-hidden="true" />
          Theo hệ thống
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
