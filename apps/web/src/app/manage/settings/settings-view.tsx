'use client'

import AppearanceSection from '@/app/manage/settings/_components/appearance-section'
import AuditHistorySection from '@/app/manage/settings/_components/audit-history-section'
import LimitsSection from '@/app/manage/settings/_components/limits-section'
import PaymentAccountSection from '@/app/manage/settings/_components/payment-account-section'
import ProfileSection from '@/app/manage/settings/_components/profile-section'
import SecuritySection from '@/app/manage/settings/_components/security-section'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { STAFF_ROLE_LABELS, StaffRole } from '@/constants/auth'
import { cn } from '@/lib/utils'
import { getInitials } from '@/lib/utils/text'
import { useAuth } from '@/providers/auth-provider'
import { Gauge, History, KeyRound, Palette, QrCode, UserCog } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const tabs: { value: string; label: string; icon: LucideIcon }[] = [
  { value: 'profile', label: 'Hồ sơ', icon: UserCog },
  { value: 'security', label: 'Bảo mật', icon: KeyRound },
  { value: 'appearance', label: 'Giao diện', icon: Palette },
]

const ownerTabs: { value: string; label: string; icon: LucideIcon }[] = [
  {
    value: 'payment',
    label: 'Nhận tiền',
    icon: QrCode,
  },
  {
    value: 'limits',
    label: 'Hạn mức',
    icon: Gauge,
  },
  {
    value: 'audit',
    label: 'Lịch sử',
    icon: History,
  },
]

export default function SettingsView() {
  const { profile } = useAuth()
  const isOwner = profile.role === StaffRole.OWNER
  const visibleTabs = isOwner ? [...tabs, ...ownerTabs] : tabs

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <Avatar className="size-16 rounded-xl border border-border/60">
          {profile.avatarUrl ? (
            <AvatarImage src={profile.avatarUrl} alt={profile.displayName} className="rounded-xl" />
          ) : null}
          <AvatarFallback className="rounded-xl bg-muted text-lg font-semibold">
            {getInitials(profile.displayName, 'ST')}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-semibold tracking-tight">{profile.displayName}</h2>
            <Badge variant={isOwner ? 'default' : 'secondary'}>{STAFF_ROLE_LABELS[profile.role]}</Badge>
          </div>
          <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
        </div>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList
          className={cn(
            'grid h-auto w-full gap-1 rounded-lg p-1',
            isOwner ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6' : 'grid-cols-3',
          )}
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon

            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex min-h-11 w-full items-center justify-center gap-1.5 px-2 py-2.5 text-xs sm:gap-2 sm:px-3 sm:py-2 sm:text-sm"
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{tab.label}</span>
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="profile" className="mt-0 focus-visible:ring-0">
          <ProfileSection />
        </TabsContent>
        <TabsContent value="security" className="mt-0 focus-visible:ring-0">
          <SecuritySection />
        </TabsContent>
        <TabsContent value="appearance" className="mt-0 focus-visible:ring-0">
          <AppearanceSection />
        </TabsContent>
        {isOwner ? (
          <>
            <TabsContent value="payment" className="mt-0 focus-visible:ring-0">
              <PaymentAccountSection />
            </TabsContent>
            <TabsContent value="limits" className="mt-0 focus-visible:ring-0">
              <LimitsSection />
            </TabsContent>
            <TabsContent value="audit" className="mt-0 focus-visible:ring-0">
              <AuditHistorySection />
            </TabsContent>
          </>
        ) : null}
      </Tabs>
    </div>
  )
}
