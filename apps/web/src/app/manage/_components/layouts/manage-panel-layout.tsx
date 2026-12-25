'use client'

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
          'min-h-dvh min-w-0 overflow-x-clip bg-background transition-[margin-left] duration-300 ease-in-out',
          sidebarOpen ? 'md:ml-72' : 'md:ml-[90px]',
        )}
      >
        <ManageNav />
        {children}
      </main>
    </>
  )
}
