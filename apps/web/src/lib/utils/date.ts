import { endOfDay, format, startOfDay } from 'date-fns'

export const toTimestamp = (value: Date | string) => {
  return value instanceof Date ? value.getTime() : new Date(value).getTime()
}

export const formatRelativeTime = (date: Date | string) => {
  const targetDate = date instanceof Date ? date : new Date(date)
  const now = new Date()
  const diffMs = now.getTime() - targetDate.getTime()
  const diffMinutes = Math.floor(diffMs / (1000 * 60))

  if (diffMinutes < 1) return 'Vừa xong'
  if (diffMinutes < 60) return `${diffMinutes} phút trước`

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours} giờ trước`

  return targetDate.toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' })
}

export const formatDateTimeToLocaleString = (date: string | Date) => {
  return format(date instanceof Date ? date : new Date(date), 'HH:mm:ss dd/MM/yyyy')
}

export const formatDateTimeToShortLocaleString = (date: string | Date) => {
  return format(date instanceof Date ? date : new Date(date), 'HH:mm dd/MM/yyyy')
}

export const formatDateTimeToTimeString = (date: string | Date) => {
  return format(date instanceof Date ? date : new Date(date), 'HH:mm:ss')
}

export const getDefaultDateRange = () => ({
  fromDate: startOfDay(new Date()),
  toDate: endOfDay(new Date()),
})

const hcmDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export const getTodayDateKeyInHcm = () => {
  const parts = hcmDateFormatter.formatToParts(new Date())
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

export const getDefaultHcmDateRange = () => {
  const [year, month, day] = getTodayDateKeyInHcm().split('-').map(Number)
  const today = new Date(year, month - 1, day)

  return {
    fromDate: startOfDay(today),
    toDate: endOfDay(today),
  }
}

export const toDateKey = (date: Date) => format(date, 'yyyy-MM-dd')

export const formatDateKeyLabel = (dateKey: string, options?: { short?: boolean }) => {
  const [year, month, day] = dateKey.split('-')
  return options?.short ? `${day}/${month}` : `${day}/${month}/${year}`
}

export const parseDateInput = (value: string, fallback: Date) => {
  const nextDate = new Date(value)
  return Number.isNaN(nextDate.getTime()) ? fallback : nextDate
}

export const formatRemainingTime = (remainingMs: number) => {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
