import ManagePanelLayout from '@/app/manage/_components/layouts/manage-panel-layout'
import { requireStaffProfile } from '@/lib/auth/guards'
import AuthProvider from '@/providers/auth-provider'

interface ManageLayoutProps {
  children: React.ReactNode
}

export default async function ManageLayout({ children }: ManageLayoutProps) {
  const profile = await requireStaffProfile()

  return (
    <AuthProvider profile={profile}>
      <ManagePanelLayout>{children}</ManagePanelLayout>
    </AuthProvider>
  )
}
