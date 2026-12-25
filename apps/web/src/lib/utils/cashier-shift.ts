import { formatCurrency } from '@/lib/utils/currency'

export type CashDifferenceKind = 'EXACT' | 'SHORT' | 'OVER'

export const getCashDifferenceKind = (differenceVnd: number | null): CashDifferenceKind | null => {
  if (differenceVnd === null) return null
  if (differenceVnd === 0) return 'EXACT'
  return differenceVnd < 0 ? 'SHORT' : 'OVER'
}

export const getCashDifferenceLabel = (differenceVnd: number | null) => {
  const kind = getCashDifferenceKind(differenceVnd)

  if (kind === 'EXACT') return 'Khớp tiền mặt'
  if (kind === 'SHORT') return `Thiếu ${formatCurrency(Math.abs(differenceVnd ?? 0))}`
  if (kind === 'OVER') return `Thừa ${formatCurrency(Math.abs(differenceVnd ?? 0))}`

  return 'Chưa chốt'
}

export const getCashDifferenceBadgeVariant = (differenceVnd: number | null) => {
  const kind = getCashDifferenceKind(differenceVnd)

  if (kind === 'EXACT') return 'success' as const

  if (kind === 'SHORT' || kind === 'OVER') return 'warning' as const

  return 'neutral' as const
}
