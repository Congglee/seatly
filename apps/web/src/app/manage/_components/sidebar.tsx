import Menu from '@/app/manage/_components/menu'
import SidebarToggle from '@/app/manage/_components/sidebar-toggle'
import Logo from '@/components/logo'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

interface SidebarProps {
  sidebarOpen: boolean
  onSidebarToggle: () => void
}

export default function Sidebar({ sidebarOpen, onSidebarToggle }: SidebarProps) {
  return (
    <aside
      className={cn(
        'fixed top-0 left-0 z-20 hidden h-dvh bg-background transition-[width] duration-300 ease-in-out md:block',
        sidebarOpen ? 'w-72' : 'w-[90px]',
      )}
    >
      <SidebarToggle sidebarOpen={sidebarOpen} onSidebarToggle={onSidebarToggle} />
      <div className="relative flex h-full flex-col overflow-hidden border-r px-3 py-4">
        <Button
          className={cn(
            'mb-1 shrink-0 transition-transform duration-300 ease-in-out [&_svg]:size-8',
            sidebarOpen ? 'translate-x-0' : 'translate-x-1',
          )}
          variant="link"
          asChild
        >
          <Link href="/">
            <Logo sideBarOpen={sidebarOpen} />
          </Link>
        </Button>
        <Menu sidebarOpen={sidebarOpen} />
      </div>
    </aside>
  )
}
