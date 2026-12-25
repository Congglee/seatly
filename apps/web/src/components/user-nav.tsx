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
import { getRoleHomePath, STAFF_ROLE_LABELS, StaffRole } from '@/constants/auth'
import { getInitials } from '@/lib/utils/text'
import { useAuth } from '@/providers/auth-provider'
import { useLogoutMutation } from '@/queries/use-auth'
import { SignOutIcon } from '@phosphor-icons/react/dist/csr/SignOut'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export default function UserNav() {
  const router = useRouter()
  const { profile } = useAuth()
  const logoutMutation = useLogoutMutation()
  const canAccessSettings = profile.role !== StaffRole.KITCHEN

  const handleLogout = async () => {
    if (logoutMutation.isPending) return

    try {
      await logoutMutation.mutateAsync()
      router.replace('/login')
      router.refresh()
    } catch {
      toast.error('Không thể đăng xuất. Vui lòng thử lại.')
    }
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Mở menu tài khoản"
        className="relative grid size-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Avatar className="size-9 transition hover:opacity-75">
          {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt={profile.displayName} /> : null}
          <AvatarFallback className="flex items-center justify-center font-medium">
            {getInitials(profile.displayName, 'ST')}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" className="w-56" sideOffset={10}>
        <div className="flex flex-col items-center justify-center gap-2 px-2.5 py-4">
          <Avatar className="size-[52px]">
            {profile.avatarUrl ? <AvatarImage src={profile.avatarUrl} alt={profile.displayName} /> : null}
            <AvatarFallback className="flex items-center justify-center text-xl font-medium">
              {getInitials(profile.displayName, 'ST')}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col items-center justify-center">
            <p className="text-sm font-semibold text-foreground">{profile.displayName}</p>
            <p className="text-xs text-muted-foreground/90 dark:text-muted-foreground/80">{profile.email}</p>
            <p className="text-xs text-muted-foreground/80">{STAFF_ROLE_LABELS[profile.role]}</p>
          </div>
        </div>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuGroup>
          <DropdownMenuItem className="min-h-11 cursor-pointer px-4 font-medium" asChild>
            <Link href={getRoleHomePath(profile.role)}>Trang chính</Link>
          </DropdownMenuItem>
          {canAccessSettings && (
            <DropdownMenuItem className="min-h-11 cursor-pointer px-4 font-medium" asChild>
              <Link href="/manage/settings">Cài đặt</Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11 cursor-pointer px-4 font-medium" onClick={handleLogout}>
          <SignOutIcon className="mr-2 size-4" />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
