import { StaffRole } from '@/constants/auth'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ChefHatIcon } from '@phosphor-icons/react/dist/csr/ChefHat'
import { MonitorIcon } from '@phosphor-icons/react/dist/csr/Monitor'
import { MoonStarsIcon } from '@phosphor-icons/react/dist/csr/MoonStars'
import { RecordIcon } from '@phosphor-icons/react/dist/csr/Record'
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck'
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun'
import { UserGearIcon } from '@phosphor-icons/react/dist/csr/UserGear'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'

export type Option<T = string> = {
  label: string
  value: T
  icon?: PhosphorIcon
}

export const tableStatusOptions: Option[] = [
  {
    label: 'Đang hoạt động',
    value: 'ACTIVE',
    icon: CheckCircleIcon,
  },
  {
    label: 'Tạm ngưng',
    value: 'INACTIVE',
    icon: XCircleIcon,
  },
]

export const dishStatusOptions: Option[] = [
  {
    label: 'Đang bán',
    value: 'ACTIVE',
    icon: CheckCircleIcon,
  },
  {
    label: 'Tạm hết',
    value: 'SOLD_OUT',
    icon: RecordIcon,
  },
  {
    label: 'Đã ẩn',
    value: 'HIDDEN',
    icon: XCircleIcon,
  },
]

export const accountRoleOptions: Option[] = [
  {
    label: 'Chủ quán',
    value: StaffRole.OWNER,
    icon: ShieldCheckIcon,
  },
  {
    label: 'Nhân viên',
    value: StaffRole.EMPLOYEE,
    icon: UserGearIcon,
  },
  {
    label: 'Bếp',
    value: StaffRole.KITCHEN,
    icon: ChefHatIcon,
  },
]

export const accountAssignableRoleOptions: Option[] = accountRoleOptions.filter(
  (option) => option.value !== StaffRole.OWNER,
)

export const accountStatusOptions: Option[] = [
  {
    label: 'Đang hoạt động',
    value: 'ACTIVE',
    icon: CheckCircleIcon,
  },
  {
    label: 'Tạm ngưng',
    value: 'INACTIVE',
    icon: XCircleIcon,
  },
]

export interface ThemeOption {
  value: string
  label: string
  icon: PhosphorIcon
  preview: 'light' | 'dark' | 'system'
}

export const themeOptions: ThemeOption[] = [
  {
    value: 'light',
    label: 'Sáng',
    icon: SunIcon,
    preview: 'light',
  },
  {
    value: 'dark',
    label: 'Tối',
    icon: MoonStarsIcon,
    preview: 'dark',
  },
  {
    value: 'system',
    label: 'Theo hệ thống',
    icon: MonitorIcon,
    preview: 'system',
  },
]
