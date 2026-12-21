import type { Metadata } from 'next'
import '@/styles/globals.css'
import { Geist } from 'next/font/google'
import { cn } from '@/lib/utils'
import { Toaster } from '@/components/ui/sonner'
import NextTopLoader from 'nextjs-toploader'
import QueryProvider from '@/providers/query-provider'
import ThemeProvider from '@/providers/theme-provider'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })

export const metadata: Metadata = {
  title: 'Seatly',
  description: 'Nền tảng phục vụ tại bàn cho quán ăn và quán nước.',
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="vi" suppressHydrationWarning className={cn('font-sans', geist.variable)}>
      <body>
        <NextTopLoader color="var(--primary)" height={3} showSpinner={false} />
        <QueryProvider>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            {children}
            <Toaster richColors />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
