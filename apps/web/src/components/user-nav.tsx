'use client'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { mockCurrentAccount } from '@/constants/mock-data'
import { LogOut } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function UserNav() {
  const router = useRouter()
  const account = mockCurrentAccount

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="relative outline-none">
        <Avatar className="size-9 transition hover:opacity-75">
          <AvatarImage src={account.avatar ?? undefined} alt={account.name} />
          <AvatarFallback className="flex items-center justify-center font-medium">
            {account.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" className="w-56" sideOffset={10}>
        <div className="flex flex-col items-center justify-center gap-2 px-2.5 py-4">
          <Avatar className="size-[52px]">
            <AvatarImage src={account.avatar ?? undefined} alt={account.name} />
            <AvatarFallback className="flex items-center justify-center text-xl font-medium">
              {account.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col items-center justify-center">
            <p className="text-sm font-semibold text-foreground">{account.name}</p>
            <p className="text-xs text-muted-foreground/90 dark:text-muted-foreground/80">{account.email}</p>
          </div>
        </div>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuGroup>
          <DropdownMenuItem className="h-9 cursor-pointer px-4 font-medium" asChild>
            <Link href="/manage/dashboard">Tổng quan</Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="h-9 cursor-pointer px-4 font-medium" asChild>
            <Link href="/manage/settings">Cài đặt</Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="h-9 cursor-pointer px-4 font-medium" onClick={() => router.push('/login')}>
          <LogOut className="mr-2 size-4" />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
