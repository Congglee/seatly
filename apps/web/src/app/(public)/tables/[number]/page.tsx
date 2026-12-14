import { Suspense } from 'react'
import Logo from '@/components/logo'
import GuestEntryForm from '@/app/(public)/tables/[number]/_components/guest-entry-form'
import GuestEntryFallback from '@/app/(public)/tables/[number]/_components/guest-entry-fallback'

export default async function GuestTableEntryPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const tableNumber = Number(number) || 1

  return (
    <main className="flex min-h-[100dvh] flex-col bg-background">
      <header className="flex items-center justify-center px-4 py-6 sm:py-12">
        <Logo wrapperClassName="pointer-events-none select-none" logoClassName="size-7" textClassName="text-xl" />
      </header>
      <div className="flex flex-1 items-start justify-center pb-8">
        <Suspense fallback={<GuestEntryFallback />}>
          <GuestEntryForm tableNumber={tableNumber} />
        </Suspense>
      </div>
    </main>
  )
}
