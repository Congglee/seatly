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
        'fixed top-0 left-0 z-20 h-screen -translate-x-full transition-[width] duration-300 ease-in-out md:translate-x-0',
        sidebarOpen ? 'w-72' : 'w-[90px]',
      )}
    >
      <SidebarToggle sidebarOpen={sidebarOpen} onSidebarToggle={onSidebarToggle} />
      <div className="relative flex h-full flex-col overflow-hidden px-3 py-4 shadow-md dark:shadow-zinc-800">
        <Button
          className={cn(
            'mb-1 transition-transform duration-300 ease-in-out [&_svg]:size-8',
            sidebarOpen ? 'translate-x-0' : 'translate-x-1',
          )}
          variant="link"
          asChild
        >
          <Link href="/manage/dashboard">
            <Logo sideBarOpen={sidebarOpen} />
          </Link>
        </Button>
        <Menu sidebarOpen={sidebarOpen} />
      </div>
    </aside>
  )
}
