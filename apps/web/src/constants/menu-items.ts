import {
  Banknote,
  ChefHat,
  CircleDollarSign,
  LayoutGrid,
  type LucideIcon,
  Settings,
  ShoppingCart,
  Square,
  UtensilsCrossed,
  Users,
} from 'lucide-react'
import { StaffRole, type StaffRoleType } from '@/constants/auth'

export type MenuGroup = {
  label: string
  menus: {
    href: string
    label: string
    icon: LucideIcon
    roles: StaffRoleType[]
    submenus: Submenu[]
  }[]
}

export type Submenu = {
  href: string
  label: string
}

export const menuItems: MenuGroup[] = [
  {
    label: '',
    menus: [
      {
        href: '/manage/dashboard',
        label: 'Tổng quan',
        icon: LayoutGrid,
        roles: [StaffRole.OWNER],
        submenus: [],
      },
    ],
  },
  {
    label: 'Quản lý vận hành',
    menus: [
      {
        href: '/manage/orders',
        label: 'Đơn hàng',
        icon: ShoppingCart,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
      {
        href: '/manage/kitchen',
        label: 'Bếp',
        icon: ChefHat,
        roles: [StaffRole.OWNER, StaffRole.KITCHEN],
        submenus: [],
      },
      {
        href: '/manage/tables',
        label: 'Bàn',
        icon: Square,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
      {
        href: '/manage/cashier-shifts',
        label: 'Ca thu ngân',
        icon: Banknote,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
    ],
  },
  {
    label: 'Quản lý thực đơn',
    menus: [
      {
        href: '/manage/dishes',
        label: 'Món ăn',
        icon: UtensilsCrossed,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
    ],
  },
  {
    label: 'Quản lý hệ thống',
    menus: [
      {
        href: '/manage/payment-reviews',
        label: 'Đối soát thanh toán',
        icon: CircleDollarSign,
        roles: [StaffRole.OWNER],
        submenus: [],
      },
      {
        href: '/manage/accounts',
        label: 'Tài khoản',
        icon: Users,
        roles: [StaffRole.OWNER],
        submenus: [],
      },
      {
        href: '/manage/settings',
        label: 'Cài đặt',
        icon: Settings,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
    ],
  },
]
