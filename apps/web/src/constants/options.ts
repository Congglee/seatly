import { MockOrderStatus, MockRole } from '@/constants/type'
import {
  BadgeCheck,
  Ban,
  CircleCheck,
  CircleDot,
  CircleX,
  Clock10,
  Loader2,
  Monitor,
  MoonStar,
  SendHorizontal,
  Sun,
  Users,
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
  { label: 'Chủ quán', value: MockRole.Owner, icon: BadgeCheck },
  { label: 'Nhân viên', value: MockRole.Employee, icon: Users },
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
