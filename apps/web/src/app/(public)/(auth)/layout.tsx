import AuthSwitcher from '@/app/(public)/(auth)/_components/auth-switcher'
import Logo from '@/components/logo'
import Link from 'next/link'

interface AuthLayoutProps {
  children: React.ReactNode
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="mx-auto min-h-screen w-full max-w-[1400px] px-8 py-6">
      <nav className="flex items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <AuthSwitcher />
      </nav>
      <div className="flex flex-col items-center justify-center pt-4">{children}</div>
    </main>
  )
}
