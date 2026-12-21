import Logo from '@/components/logo'
import Link from 'next/link'

interface AuthLayoutProps {
  children: React.ReactNode
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col px-5 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-8">
      <nav aria-label="Trang chủ Seatly" className="flex items-center">
        <Link
          href="/"
          aria-label="Seatly — về trang chủ"
          className="inline-flex min-h-11 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Logo />
        </Link>
      </nav>
      <div className="flex flex-1 flex-col items-center justify-center py-6 sm:py-8 lg:py-10">{children}</div>
    </main>
  )
}
