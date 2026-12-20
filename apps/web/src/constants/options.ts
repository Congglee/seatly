import { StaffRole } from '@/constants/auth'
import {
  ChefHat,
  CircleCheck,
  CircleDot,
  CircleX,
  Monitor,
  MoonStar,
  ShieldCheck,
  Sun,
  UserCog,
  type LucideIcon,
} from 'lucide-react'

export type Option<T = string> = {
  label: string
  value: T
  icon?: LucideIcon
}

export const tableStatusOptions: Option[] = [
  { label: 'Đang hoạt động', value: 'ACTIVE', icon: CircleCheck },
  { label: 'Tạm ngưng', value: 'INACTIVE', icon: CircleX },
]

export const dishStatusOptions: Option[] = [
  { label: 'Đang bán', value: 'ACTIVE', icon: CircleCheck },
  { label: 'Tạm hết', value: 'SOLD_OUT', icon: CircleDot },
  { label: 'Đã ẩn', value: 'HIDDEN', icon: CircleX },
]

export const accountRoleOptions: Option[] = [
  { label: 'Chủ quán', value: StaffRole.OWNER, icon: ShieldCheck },
  { label: 'Nhân viên', value: StaffRole.EMPLOYEE, icon: UserCog },
  { label: 'Bếp', value: StaffRole.KITCHEN, icon: ChefHat },
]

export const accountAssignableRoleOptions: Option[] = accountRoleOptions.filter(
  (option) => option.value !== StaffRole.OWNER,
)

export const accountStatusOptions: Option[] = [
  { label: 'Đang hoạt động', value: 'ACTIVE', icon: CircleCheck },
  { label: 'Tạm ngưng', value: 'INACTIVE', icon: CircleX },
]

export interface ThemeOption {
  value: string
  label: string
  icon: LucideIcon
  preview: 'light' | 'dark' | 'system'
}

export const themeOptions: ThemeOption[] = [
  {
    value: 'light',
    label: 'Sáng',
    icon: Sun,
    preview: 'light',
  },
  {
    value: 'dark',
    label: 'Tối',
    icon: MoonStar,
    preview: 'dark',
  },
  {
    value: 'system',
    label: 'Theo hệ thống',
    icon: Monitor,
    preview: 'system',
  },
]
