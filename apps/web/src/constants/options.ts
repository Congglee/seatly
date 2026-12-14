import { MockDishStatus, MockOrderStatus, MockRole, MockTableStatus } from '@/constants/type'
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
  { label: 'Còn trống', value: MockTableStatus.Available, icon: CircleCheck },
  { label: 'Đã ẩn', value: MockTableStatus.Hidden, icon: CircleX },
  { label: 'Đã đặt trước', value: MockTableStatus.Reserved, icon: CircleDot },
]

export const dishStatusOptions: Option[] = [
  { label: 'Có sẵn', value: MockDishStatus.Available, icon: CircleCheck },
  { label: 'Tạm hết', value: MockDishStatus.Unavailable, icon: CircleDot },
  { label: 'Đã ẩn', value: MockDishStatus.Hidden, icon: CircleX },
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
  description: string
  icon: LucideIcon
  preview: 'light' | 'dark' | 'system'
}

export const themeOptions: ThemeOption[] = [
  {
    value: 'light',
    label: 'Sáng',
    description: 'Giao diện sáng, gọn gàng cho ban ngày.',
    icon: Sun,
    preview: 'light',
  },
  {
    value: 'dark',
    label: 'Tối',
    description: 'Dịu mắt hơn trong môi trường thiếu sáng.',
    icon: MoonStar,
    preview: 'dark',
  },
  {
    value: 'system',
    label: 'Theo hệ thống',
    description: 'Tự động theo cài đặt của thiết bị.',
    icon: Monitor,
    preview: 'system',
  },
]
