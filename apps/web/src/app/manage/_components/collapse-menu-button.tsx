import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { Submenu } from '@/constants/menu-items'
import { cn } from '@/lib/utils'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { DotIcon } from '@phosphor-icons/react/dist/csr/Dot'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

interface CollapseMenuButtonProps {
  icon: PhosphorIcon
  label: string
  active: boolean
  submenus: Submenu[]
  sidebarOpen: boolean
  onNavigate?: () => void
}

export default function CollapseMenuButton({
  icon: Icon,
  label,
  active,
  submenus,
  sidebarOpen,
  onNavigate,
}: CollapseMenuButtonProps) {
  const pathname = usePathname()
  const isSubmenuActive = submenus.some(({ href }) => pathname === href)
  const [open, setOpen] = useState(active || isSubmenuActive)

  useEffect(() => {
    if (active || isSubmenuActive) {
      setOpen(true)
    }
  }, [active, isSubmenuActive])

  return sidebarOpen ? (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full">
      <CollapsibleTrigger className="mb-1 [&[data-state=open]>div>div>svg]:rotate-180" asChild>
        <Button
          variant={active || isSubmenuActive ? 'secondary' : 'ghost'}
          className="h-11 w-full justify-start focus-visible:ring-inset focus-visible:ring-offset-0 [&_svg]:size-[18px]"
        >
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center">
              <span className="mr-4">
                <Icon size={18} weight={active || isSubmenuActive ? 'fill' : 'regular'} />
              </span>
              <p className="max-w-[150px] truncate">{label}</p>
            </div>
            <div>
              <CaretDownIcon size={18} className="transition-transform duration-200" />
            </div>
          </div>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {submenus.map(({ href, label: submenuLabel }) => {
          const submenuActive = pathname === href

          return (
            <Button
              key={href}
              variant={submenuActive ? 'secondary' : 'ghost'}
              className="mb-1 h-11 w-full justify-start gap-0 focus-visible:ring-inset focus-visible:ring-offset-0 [&_svg]:size-[18px]"
              asChild
            >
              <Link href={href} aria-current={submenuActive ? 'page' : undefined} onClick={onNavigate}>
                <span className="mr-4 ml-2">
                  <DotIcon weight="fill" />
                </span>
                <p className="max-w-[170px] truncate">{submenuLabel}</p>
              </Link>
            </Button>
          )
        })}
      </CollapsibleContent>
    </Collapsible>
  ) : (
    <DropdownMenu>
      <TooltipProvider disableHoverableContent>
        <Tooltip delayDuration={100}>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant={active || isSubmenuActive ? 'secondary' : 'ghost'}
                className="mb-1 h-11 w-full justify-start focus-visible:ring-inset focus-visible:ring-offset-0"
              >
                <span className={cn(sidebarOpen === false ? '' : 'mr-4')}>
                  <Icon size={18} weight={active || isSubmenuActive ? 'fill' : 'regular'} />
                </span>
                <p className={cn('max-w-[200px] truncate', sidebarOpen === false ? 'opacity-0' : 'opacity-100')}>
                  {label}
                </p>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="right" align="start" alignOffset={2}>
            {label}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent side="right" sideOffset={25} align="start">
        <DropdownMenuLabel className="max-w-[190px] truncate">{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {submenus.map(({ href, label: submenuLabel }) => (
          <DropdownMenuItem key={href} asChild>
            <Link className="cursor-pointer" href={href} onClick={onNavigate}>
              <p className="max-w-[180px] truncate">{submenuLabel}</p>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
