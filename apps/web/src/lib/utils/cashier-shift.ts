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

export const getCashDifferenceBadgeClassName = (differenceVnd: number | null) => {
  const kind = getCashDifferenceKind(differenceVnd)

  if (kind === 'EXACT') {
    return 'border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
  }

  if (kind === 'SHORT' || kind === 'OVER') {
    return 'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300'
  }

  return ''
}
