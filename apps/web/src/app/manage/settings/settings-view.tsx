'use client'

import AppearanceSection from '@/app/manage/settings/_components/appearance-section'
import AuditHistorySection from '@/app/manage/settings/_components/audit-history-section'
import LimitsSection from '@/app/manage/settings/_components/limits-section'
import PaymentAccountSection from '@/app/manage/settings/_components/payment-account-section'
import ProfileSection from '@/app/manage/settings/_components/profile-section'
import SecuritySection from '@/app/manage/settings/_components/security-section'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StaffRole } from '@/constants/auth'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise'
import { GaugeIcon } from '@phosphor-icons/react/dist/csr/Gauge'
import { KeyIcon } from '@phosphor-icons/react/dist/csr/Key'
import { PaletteIcon } from '@phosphor-icons/react/dist/csr/Palette'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { UserGearIcon } from '@phosphor-icons/react/dist/csr/UserGear'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

interface SettingsTab {
  value: string
  label: string
  icon: PhosphorIcon
}

const tabs: SettingsTab[] = [
  {
    value: 'profile',
    label: 'Hồ sơ',
    icon: UserGearIcon,
  },
  {
    value: 'security',
    label: 'Bảo mật',
    icon: KeyIcon,
  },
  {
    value: 'appearance',
    label: 'Giao diện',
    icon: PaletteIcon,
  },
]

const ownerTabs: SettingsTab[] = [
  {
    value: 'payment',
    label: 'Nhận tiền',
    icon: QrCodeIcon,
  },
  {
    value: 'limits',
    label: 'Hạn mức',
    icon: GaugeIcon,
  },
  {
    value: 'audit',
    label: 'Lịch sử',
    icon: ClockCounterClockwiseIcon,
  },
]

const keepTabVisible = (tab: HTMLElement | null) => {
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export default function SettingsView() {
  const { profile } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isOwner = profile.role === StaffRole.OWNER
  const visibleTabs = isOwner ? [...tabs, ...ownerTabs] : tabs
  const tabParam = searchParams.get('tab')
  const activeTab = visibleTabs.some((tab) => tab.value === tabParam) ? (tabParam as string) : 'profile'

  const handleTabChange = (value: string) => {
    const nextTab = visibleTabs.some((tab) => tab.value === value) ? value : 'profile'
    const next = new URLSearchParams(searchParams.toString())

    if (nextTab === 'profile') {
      next.delete('tab')
    } else {
      next.set('tab', nextTab)
    }

    if (nextTab !== 'audit') {
      next.delete('entity')
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  useEffect(() => {
    keepTabVisible(document.querySelector<HTMLElement>('#settings-tabs-list [role="tab"][data-state="active"]'))
  }, [activeTab])

  return (
    <div className="mt-4">
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4 sm:space-y-5">
        <TabsList
          id="settings-tabs-list"
          aria-label="Cài đặt"
          className={cn(
            'flex h-auto w-full max-w-full items-center justify-start gap-1 overflow-x-auto rounded-lg p-1 md:grid md:overflow-visible',
            isOwner ? 'md:grid-cols-6' : 'md:grid-cols-3',
          )}
        >
          {visibleTabs.map((tab) => {
            const Icon = tab.icon

            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex min-h-11 min-w-0 shrink-0 items-center justify-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap sm:gap-2 sm:text-sm md:w-full md:shrink"
                onFocus={(event) => keepTabVisible(event.currentTarget)}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{tab.label}</span>
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="profile" className="mt-0">
          <ProfileSection />
        </TabsContent>
        <TabsContent value="security" className="mt-0">
          <SecuritySection />
        </TabsContent>
        <TabsContent value="appearance" className="mt-0">
          <AppearanceSection />
        </TabsContent>
        {isOwner ? (
          <>
            <TabsContent value="payment" className="mt-0">
              <PaymentAccountSection />
            </TabsContent>
            <TabsContent value="limits" className="mt-0">
              <LimitsSection />
            </TabsContent>
            <TabsContent value="audit" className="mt-0">
              <AuditHistorySection />
            </TabsContent>
          </>
        ) : null}
      </Tabs>
    </div>
  )
}
