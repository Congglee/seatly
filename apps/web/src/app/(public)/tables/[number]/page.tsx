import Logo from '@/components/logo'
import { redirect } from 'next/navigation'

interface GuestTableEntryPageProps {
  params: Promise<{ number: string }>
  searchParams: Promise<{ token?: string | string[] }>
}

const GuestTableEntryPage = async ({ searchParams }: GuestTableEntryPageProps) => {
  const { token } = await searchParams
  const tokenValue = Array.isArray(token) ? token[0] : token

  if (tokenValue) {
    redirect(`/t/${encodeURIComponent(tokenValue)}`)
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <Logo wrapperClassName="pointer-events-none select-none" logoClassName="size-7" textClassName="text-xl" />
      <div className="max-w-sm space-y-1.5">
        <h1 className="text-lg font-semibold text-foreground">Mã QR không hợp lệ</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Vui lòng quét mã QR mới trên bàn hoặc nhờ nhân viên hỗ trợ để bắt đầu.
        </p>
      </div>
    </main>
  )
}

export default GuestTableEntryPage
