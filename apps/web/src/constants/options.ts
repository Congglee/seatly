import { StaffRole } from '@/constants/auth'
import { MockOrderStatus } from '@/constants/type'
import {
  BadgeCheck,
  Ban,
  ChefHat,
  CircleCheck,
  CircleDot,
  CircleX,
  Clock10,
  Loader2,
  Monitor,
  MoonStar,
  SendHorizontal,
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

export const orderStatusOptions: Option[] = [
  { label: 'Chờ xử lý', value: MockOrderStatus.Pending, icon: Clock10 },
  { label: 'Đang chế biến', value: MockOrderStatus.Processing, icon: Loader2 },
  { label: 'Đã từ chối', value: MockOrderStatus.Rejected, icon: Ban },
  { label: 'Đã giao', value: MockOrderStatus.Delivered, icon: SendHorizontal },
  { label: 'Đã thanh toán', value: MockOrderStatus.Paid, icon: BadgeCheck },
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
