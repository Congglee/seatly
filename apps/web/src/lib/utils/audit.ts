import { formatCurrency } from '@/lib/utils/currency'
import type { AuditAction, AuditEntityType, AuditLogType } from '@seatly/shared'

export const AUDIT_ENTITY_LABELS: Record<AuditEntityType, string> = {
  RESTAURANT_SETTINGS: 'Cấu hình quán',
  RESTAURANT_PAYMENT_ACCOUNT: 'Tài khoản nhận tiền',
  MEMBERSHIP: 'Nhân viên',
  DINING_TABLE: 'Bàn',
  MENU_CATEGORY: 'Danh mục',
  MENU_ITEM: 'Món',
  MENU_OPTION: 'Tuỳ chọn',
}

const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Tạo',
  UPDATE: 'Cập nhật',
  STATUS_CHANGE: 'Đổi trạng thái',
  ROTATE_QR: 'Đổi QR',
}

const AUDIT_FIELD_ORDER = [
  'name',
  'email',
  'avatarUrl',
  'role',
  'categoryName',
  'priceVnd',
  'prepMinutes',
  'status',
  'capacity',
  'isActive',
  'sortOrder',
  'description',
  'imageUrl',
] as const

const AUDIT_FIELD_LABELS: Record<(typeof AUDIT_FIELD_ORDER)[number], string> = {
  name: 'Tên',
  email: 'Email',
  avatarUrl: 'Ảnh đại diện',
  role: 'Vai trò',
  categoryName: 'Danh mục',
  priceVnd: 'Giá',
  prepMinutes: 'Thời gian chuẩn bị',
  status: 'Trạng thái',
  capacity: 'Sức chứa',
  isActive: 'Trạng thái tuỳ chọn',
  sortOrder: 'Thứ tự',
  description: 'Mô tả',
  imageUrl: 'Ảnh',
}

export interface AuditFieldChange {
  label: string
  before: string | null
  after: string | null
}

const getAuditEntityName = (log: AuditLogType) => {
  const name = log.newValues?.name ?? log.oldValues?.name
  return typeof name === 'string' && name.trim() ? name.trim() : null
}

export const getAuditLogHeading = (log: AuditLogType) => {
  const entityLabel = AUDIT_ENTITY_LABELS[log.entityType] ?? 'Dữ liệu'
  const name = getAuditEntityName(log)
  const isDelete = log.action === 'UPDATE' && log.newValues === null

  if (isDelete) {
    return `Xoá ${entityLabel.toLowerCase()}${name ? `: ${name}` : ''}`
  }

  return `${AUDIT_ACTION_LABELS[log.action]} ${entityLabel.toLowerCase()}${name ? `: ${name}` : ''}`
}

const formatAuditValue = (entityType: AuditEntityType, key: (typeof AUDIT_FIELD_ORDER)[number], value: unknown) => {
  if (value === null || value === undefined || value === '') {
    if (entityType === 'DINING_TABLE' && key === 'capacity') return 'Không đặt'
    return 'Không có'
  }

  if (key === 'avatarUrl') return 'Đã đặt ảnh'
  if (key === 'priceVnd' && typeof value === 'number') return formatCurrency(value)
  if (key === 'prepMinutes' && typeof value === 'number') return `${value} phút`
  if (key === 'capacity' && typeof value === 'number') return `${value} khách`
  if (key === 'isActive' && typeof value === 'boolean') return value ? 'Đang bật' : 'Đang tắt'
  if (key === 'sortOrder' && typeof value === 'number') return String(value)
  if (key === 'role' && entityType === 'MEMBERSHIP' && typeof value === 'string') {
    const roleLabels: Record<string, string> = {
      OWNER: 'Chủ quán',
      EMPLOYEE: 'Nhân viên',
      KITCHEN: 'Bếp',
    }

    return roleLabels[value] ?? value
  }

  if (key === 'status' && typeof value === 'string') {
    if (entityType === 'DINING_TABLE' || entityType === 'MEMBERSHIP') {
      return value === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm ngưng'
    }

    const statusLabels: Record<string, string> = {
      ACTIVE: 'Đang bán',
      SOLD_OUT: 'Tạm hết',
      HIDDEN: 'Đang ẩn',
    }

    return statusLabels[value] ?? value
  }

  return String(value)
}

export const getAuditLogChanges = (log: AuditLogType): AuditFieldChange[] => {
  if (!log.newValues) {
    return []
  }

  const oldValues = log.oldValues ?? {}
  const changes: AuditFieldChange[] = []

  for (const key of AUDIT_FIELD_ORDER) {
    const oldValue = oldValues[key] ?? null
    const newValue = log.newValues[key] ?? null

    if (JSON.stringify(oldValue) === JSON.stringify(newValue)) {
      continue
    }

    if (log.action === 'CREATE' && (newValue === null || newValue === '')) {
      continue
    }

    changes.push({
      label: AUDIT_FIELD_LABELS[key],
      before: log.action === 'CREATE' ? null : formatAuditValue(log.entityType, key, oldValue),
      after: formatAuditValue(log.entityType, key, newValue),
    })
  }

  return changes
}
