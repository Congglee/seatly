'use client'

import Logo from '@/components/logo'
import { Badge } from '@/components/ui/badge'
import { useGuestSessionQuery } from '@/queries/use-guest'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'

interface GuestLayoutProps {
  children: React.ReactNode
}

export default function GuestLayout({ children }: GuestLayoutProps) {
  const session = useGuestSessionQuery()
  const tableName = session.isSuccess && session.data.status === 'OPEN' ? session.data.table.name : null
  return (
    <main className="flex min-h-[100dvh] flex-col overflow-x-clip bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
          <Logo wrapperClassName="pointer-events-none select-none" logoClassName="size-5" textClassName="text-base" />
          <div className="min-w-0">
            <Badge variant="secondary" className="max-w-full gap-1.5 px-3 py-1 text-sm font-semibold whitespace-normal">
              <ForkKnifeIcon className="size-3" weight="regular" aria-hidden="true" />
              <span className="wrap-anywhere">{tableName ?? 'Khách'}</span>
            </Badge>
          </div>
        </div>
      </header>
      {children}
    </main>
  )
}
