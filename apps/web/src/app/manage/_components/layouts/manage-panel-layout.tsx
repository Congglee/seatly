'use client'

import ManageFooter from '@/app/manage/_components/manage-footer'
import ManageNav from '@/app/manage/_components/manage-nav'
import Sidebar from '@/app/manage/_components/sidebar'
import { cn } from '@/lib/utils'
import { useState } from 'react'

interface ManagePanelLayoutProps {
  children: React.ReactNode
}

export default function ManagePanelLayout({ children }: ManagePanelLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <>
      <Sidebar sidebarOpen={sidebarOpen} onSidebarToggle={() => setSidebarOpen((current) => !current)} />
      <main
        className={cn(
          'min-h-[calc(100vh-56px)] bg-zinc-50 transition-[margin-left] duration-300 ease-in-out dark:bg-zinc-900',
          sidebarOpen ? 'md:ml-72' : 'md:ml-[90px]',
        )}
      >
        <ManageNav />
        {children}
      </main>
      <footer
        className={cn('transition-[margin-left] duration-300 ease-in-out', sidebarOpen ? 'md:ml-72' : 'md:ml-[90px]')}
      >
        <ManageFooter />
      </footer>
    </>
  )
}
