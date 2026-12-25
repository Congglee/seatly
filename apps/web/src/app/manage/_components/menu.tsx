'use client'

import CollapseMenuButton from '@/app/manage/_components/collapse-menu-button'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { menuItems } from '@/constants/menu-items'
import { useLogoutMutation } from '@/queries/use-auth'
import { useAuth } from '@/providers/auth-provider'
import { cn } from '@/lib/utils'
import { DotsThreeIcon } from '@phosphor-icons/react/dist/csr/DotsThree'
import { SignOutIcon } from '@phosphor-icons/react/dist/csr/SignOut'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'

interface MenuProps {
  sidebarOpen: boolean
  onNavigate?: () => void
}

export default function Menu({ sidebarOpen, onNavigate }: MenuProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { profile } = useAuth()
  const logoutMutation = useLogoutMutation()

  const visibleMenuGroups = menuItems
    .map((group) => ({
      ...group,
      menus: group.menus.filter((item) => item.roles.includes(profile.role)),
    }))
    .filter((group) => group.menus.length > 0)

  const checkMenuActiveLink = (href: string) => {
    if (href === '') return false
    if (href === '/manage') return pathname === href
    return pathname.includes(href)
  }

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
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
      <ScrollArea className="min-h-0 w-full flex-1 [&>div>div[style]]:block!">
        <nav className="mt-6 w-full pb-2 md:mt-6">
          <ul className="flex flex-col items-start space-y-1 px-2">
            {visibleMenuGroups.map(({ label, menus }, index) => (
              <li className={cn('w-full', label && 'pt-5')} key={index}>
                {(sidebarOpen && label) || sidebarOpen === undefined ? (
                  <p className="max-w-[248px] truncate px-4 pb-2 text-sm font-medium text-muted-foreground">{label}</p>
                ) : !sidebarOpen && sidebarOpen !== undefined && label ? (
                  <TooltipProvider>
                    <Tooltip delayDuration={100}>
                      <TooltipTrigger className="w-full">
                        <div className="flex w-full items-center justify-center">
                          <DotsThreeIcon className="h-5 w-5" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        <p>{label}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <p className="pb-2" />
                )}
                {menus.map(({ href, label, icon: Icon, submenus }, menuIndex) => {
                  const active = checkMenuActiveLink(href)

                  return submenus.length === 0 ? (
                    <div className="w-full" key={menuIndex}>
                      <TooltipProvider disableHoverableContent>
                        <Tooltip delayDuration={100}>
                          <TooltipTrigger asChild>
                            <Button
                              variant={active ? 'secondary' : 'ghost'}
                              className="mb-1 h-11 w-full justify-start gap-0 focus-visible:ring-inset focus-visible:ring-offset-0 [&_svg]:size-[18px]"
                              asChild
                            >
                              <Link href={href} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
                                <span className={cn(sidebarOpen === false ? '' : 'mr-4')}>
                                  <Icon weight={active ? 'fill' : 'regular'} />
                                </span>
                                <p
                                  className={cn(
                                    'max-w-[200px] truncate',
                                    sidebarOpen === false ? '-translate-x-96 opacity-0' : 'translate-x-0 opacity-100',
                                  )}
                                >
                                  {label}
                                </p>
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          {sidebarOpen === false && <TooltipContent side="right">{label}</TooltipContent>}
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  ) : (
                    <div className="w-full" key={menuIndex}>
                      <CollapseMenuButton
                        icon={Icon}
                        label={label}
                        active={active}
                        submenus={submenus}
                        sidebarOpen={sidebarOpen}
                        onNavigate={onNavigate}
                      />
                    </div>
                  )
                })}
              </li>
            ))}
          </ul>
        </nav>
      </ScrollArea>

      <div className="z-20 w-full shrink-0 bg-background px-2 py-4">
        <TooltipProvider disableHoverableContent>
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                className="h-11 w-full justify-center"
                aria-label="Đăng xuất"
                onClick={handleLogout}
              >
                <span className={cn(sidebarOpen === false ? '' : 'mr-4')}>
                  <SignOutIcon size={18} />
                </span>
                <p className={cn('whitespace-nowrap', sidebarOpen === false ? 'hidden opacity-0' : 'opacity-100')}>
                  Đăng xuất
                </p>
              </Button>
            </TooltipTrigger>
            {sidebarOpen === false && (
              <TooltipContent side="right">
                <span>Đăng xuất</span>
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}
