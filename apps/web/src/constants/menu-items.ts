import { ChefHatIcon } from '@phosphor-icons/react/dist/csr/ChefHat'
import { CurrencyCircleDollarIcon } from '@phosphor-icons/react/dist/csr/CurrencyCircleDollar'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { GearIcon } from '@phosphor-icons/react/dist/csr/Gear'
import { MoneyIcon } from '@phosphor-icons/react/dist/csr/Money'
import { ShoppingCartIcon } from '@phosphor-icons/react/dist/csr/ShoppingCart'
import { SquareIcon } from '@phosphor-icons/react/dist/csr/Square'
import { SquaresFourIcon } from '@phosphor-icons/react/dist/csr/SquaresFour'
import { UsersIcon } from '@phosphor-icons/react/dist/csr/Users'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { StaffRole, type StaffRoleType } from '@/constants/auth'

export type MenuGroup = {
  label: string
  menus: {
    href: string
    label: string
    icon: PhosphorIcon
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
        icon: SquaresFourIcon,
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
        icon: ShoppingCartIcon,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
      {
        href: '/manage/kitchen',
        label: 'Bếp',
        icon: ChefHatIcon,
        roles: [StaffRole.OWNER, StaffRole.KITCHEN],
        submenus: [],
      },
      {
        href: '/manage/tables',
        label: 'Bàn',
        icon: SquareIcon,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
      {
        href: '/manage/cashier-shifts',
        label: 'Ca thu ngân',
        icon: MoneyIcon,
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
        icon: ForkKnifeIcon,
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
        label: 'Đối soát giao dịch',
        icon: CurrencyCircleDollarIcon,
        roles: [StaffRole.OWNER],
        submenus: [],
      },
      {
        href: '/manage/accounts',
        label: 'Tài khoản',
        icon: UsersIcon,
        roles: [StaffRole.OWNER],
        submenus: [],
      },
      {
        href: '/manage/settings',
        label: 'Cài đặt',
        icon: GearIcon,
        roles: [StaffRole.OWNER, StaffRole.EMPLOYEE],
        submenus: [],
      },
    ],
  },
]
