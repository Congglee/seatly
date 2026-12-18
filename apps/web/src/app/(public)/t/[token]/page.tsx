import GuestEntryFlow from '@/app/(public)/t/[token]/_components/guest-entry-flow'
import Logo from '@/components/logo'

interface GuestTokenEntryProps {
  params: Promise<{ token: string }>
}

export default async function GuestTokenEntry({ params }: GuestTokenEntryProps) {
  const { token } = await params

  return (
    <main className="flex min-h-[100dvh] flex-col bg-background">
      <header className="flex items-center justify-center px-4 py-6 sm:py-12">
        <Logo wrapperClassName="pointer-events-none select-none" logoClassName="size-7" textClassName="text-xl" />
      </header>
      <div className="flex flex-1 items-start justify-center px-4 pb-8">
        <GuestEntryFlow token={token} />
      </div>
    </main>
  )
}
