import type { KitchenTabQueueItemType } from '@seatly/shared'

// Busy thresholds follow BR-042; portions are used as the kitchen workload unit.
export const KITCHEN_BUSY_QUANTITY_THRESHOLD = 20
export const KITCHEN_BUSY_WAIT_MINUTES = 15

const MINUTE_MS = 60_000
const metricFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
})

export const formatKitchenMetric = (value: number) => metricFormatter.format(value)

export interface KitchenDispatchSummary {
  activeQuantity: number
  longestWaitMinutes: number
  isBusy: boolean
}

export interface KitchenItemGroupTable {
  tableName: string
  tabLabel: string
  quantity: number
}

export interface KitchenItemGroup {
  key: string
  nameSnapshot: string
  options: string[]
  note: string | null
  lineCount: number
  totalQuantity: number
  pendingQuantity: number
  acceptedQuantity: number
  preparingQuantity: number
  tables: KitchenItemGroupTable[]
}

interface KitchenItemGroupDraft {
  key: string
  nameSnapshot: string
  options: string[]
  note: string | null
  lineCount: number
  totalQuantity: number
  pendingQuantity: number
  acceptedQuantity: number
  preparingQuantity: number
  earliestDueAtMs: number
  tableQuantities: Map<string, KitchenItemGroupTable>
}

export const getWaitMinutes = (createdAt: string | Date, now = Date.now()) => {
  const createdAtMs = new Date(createdAt).getTime()

  if (Number.isNaN(createdAtMs)) return 0

  return Math.max(0, Math.floor((now - createdAtMs) / MINUTE_MS))
}

export const getWaitLabel = (createdAt: string | Date, now = Date.now()) => {
  const minutes = getWaitMinutes(createdAt, now)

  if (minutes < 1) return 'Vừa gửi'

  if (minutes < 60) return `Đã chờ ${minutes} phút`

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  return remainingMinutes > 0 ? `Đã chờ ${hours} giờ ${remainingMinutes} phút` : `Đã chờ ${hours} giờ`
}

export const isLongWaiting = (createdAt: string | Date, now = Date.now()) => {
  return getWaitMinutes(createdAt, now) > KITCHEN_BUSY_WAIT_MINUTES
}

export const getKitchenDispatchSummary = (
  items: KitchenTabQueueItemType[],
  now = Date.now(),
): KitchenDispatchSummary => {
  let activeQuantity = 0
  let earliestCreatedAtMs: number | null = null

  for (const item of items) {
    activeQuantity += item.quantity

    const createdAtMs = new Date(item.createdAt).getTime()

    if (!Number.isNaN(createdAtMs) && (earliestCreatedAtMs === null || createdAtMs < earliestCreatedAtMs)) {
      earliestCreatedAtMs = createdAtMs
    }
  }

  const longestWaitMs = earliestCreatedAtMs === null ? 0 : Math.max(0, now - earliestCreatedAtMs)
  const longestWaitMinutes = Math.floor(longestWaitMs / MINUTE_MS)

  return {
    activeQuantity,
    longestWaitMinutes,
    isBusy: activeQuantity >= KITCHEN_BUSY_QUANTITY_THRESHOLD || longestWaitMs > KITCHEN_BUSY_WAIT_MINUTES * MINUTE_MS,
  }
}

export interface KitchenTableGroup {
  key: string
  sessionId: string
  tabId: string
  tableName: string
  tabLabel: string
  guestDisplayName: string | null
  items: KitchenTabQueueItemType[]
}

const groupKitchenItemsByTableTab = (items: KitchenTabQueueItemType[]): KitchenTableGroup[] => {
  const groups = new Map<string, KitchenTableGroup>()

  for (const item of items) {
    const key = `${item.session.id}:${item.tabId}`
    const existing = groups.get(key)

    if (existing) {
      existing.items.push(item)
    } else {
      groups.set(key, {
        key,
        sessionId: item.session.id,
        tabId: item.tabId,
        tableName: item.session.tableName,
        tabLabel: item.tab.label,
        guestDisplayName: item.session.guestDisplayName,
        items: [item],
      })
    }
  }

  return Array.from(groups.values())
}

const timeValue = (value: string) => {
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

export const groupKitchenQueueByTableTab = (items: KitchenTabQueueItemType[]): KitchenTableGroup[] => {
  return groupKitchenItemsByTableTab(items)
    .map((group) => ({
      ...group,
      items: [...group.items].sort((left, right) => timeValue(left.dueAt) - timeValue(right.dueAt)),
    }))
    .sort(
      (left, right) =>
        timeValue(left.items[0]?.dueAt ?? '') - timeValue(right.items[0]?.dueAt ?? '') ||
        left.tableName.localeCompare(right.tableName, 'vi') ||
        left.tabLabel.localeCompare(right.tabLabel, 'vi'),
    )
}

export const groupKitchenReadyByTableTab = (items: KitchenTabQueueItemType[]): KitchenTableGroup[] => {
  return groupKitchenItemsByTableTab(items)
    .map((group) => ({
      ...group,
      items: [...group.items].sort((left, right) => timeValue(left.updatedAt) - timeValue(right.updatedAt)),
    }))
    .sort(
      (left, right) =>
        timeValue(left.items[0]?.updatedAt ?? '') - timeValue(right.items[0]?.updatedAt ?? '') ||
        left.tableName.localeCompare(right.tableName, 'vi') ||
        left.tabLabel.localeCompare(right.tabLabel, 'vi'),
    )
}

export const groupKitchenHistoryByTableTab = (items: KitchenTabQueueItemType[]): KitchenTableGroup[] => {
  return groupKitchenItemsByTableTab(items)
    .map((group) => ({
      ...group,
      items: [...group.items].sort((left, right) => timeValue(right.updatedAt) - timeValue(left.updatedAt)),
    }))
    .sort(
      (left, right) =>
        timeValue(right.items[0]?.updatedAt ?? '') - timeValue(left.items[0]?.updatedAt ?? '') ||
        left.tableName.localeCompare(right.tableName, 'vi') ||
        left.tabLabel.localeCompare(right.tabLabel, 'vi'),
    )
}

export const groupKitchenQueueItems = (items: KitchenTabQueueItemType[]): KitchenItemGroup[] => {
  const groups = new Map<string, KitchenItemGroupDraft>()

  for (const item of items) {
    const key = [item.menuItemId, item.nameSnapshot, item.optionSetKey, item.note ?? ''].join('\u0000')
    let group = groups.get(key)

    if (!group) {
      group = {
        key,
        nameSnapshot: item.nameSnapshot,
        options: item.options.map((option) => option.optionNameSnapshot),
        note: item.note,
        lineCount: 0,
        totalQuantity: 0,
        pendingQuantity: 0,
        acceptedQuantity: 0,
        preparingQuantity: 0,
        earliestDueAtMs: new Date(item.dueAt).getTime(),
        tableQuantities: new Map(),
      }
      groups.set(key, group)
    }

    group.lineCount += 1
    group.totalQuantity += item.quantity

    if (item.status === 'PENDING') {
      group.pendingQuantity += item.quantity
    } else if (item.status === 'ACCEPTED') {
      group.acceptedQuantity += item.quantity
    } else if (item.status === 'PREPARING') {
      group.preparingQuantity += item.quantity
    }

    const dueAtMs = new Date(item.dueAt).getTime()

    if (dueAtMs < group.earliestDueAtMs) {
      group.earliestDueAtMs = dueAtMs
    }

    const tableKey = `${item.session.tableName}\u0000${item.tab.label}`
    const existingTable = group.tableQuantities.get(tableKey)

    if (existingTable) {
      existingTable.quantity += item.quantity
    } else {
      group.tableQuantities.set(tableKey, {
        tableName: item.session.tableName,
        tabLabel: item.tab.label,
        quantity: item.quantity,
      })
    }
  }

  return Array.from(groups.values())
    .sort((left, right) => left.earliestDueAtMs - right.earliestDueAtMs)
    .map((group) => ({
      key: group.key,
      nameSnapshot: group.nameSnapshot,
      options: group.options,
      note: group.note,
      lineCount: group.lineCount,
      totalQuantity: group.totalQuantity,
      pendingQuantity: group.pendingQuantity,
      acceptedQuantity: group.acceptedQuantity,
      preparingQuantity: group.preparingQuantity,
      tables: Array.from(group.tableQuantities.values()).sort(
        (left, right) =>
          right.quantity - left.quantity ||
          left.tableName.localeCompare(right.tableName, 'vi') ||
          left.tabLabel.localeCompare(right.tabLabel, 'vi'),
      ),
    }))
}
