export const formatCurrency = (value: number, options?: { showSymbol?: boolean }) => {
  return new Intl.NumberFormat('vi-VN', {
    style: options?.showSymbol !== false ? 'currency' : 'decimal',
    currency: 'VND',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

const formatCompactNumber = (value: number) =>
  new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 1,
  }).format(value)

export const formatCompactCurrency = (value: number) => {
  const absoluteValue = Math.abs(value)

  if (absoluteValue >= 1_000_000_000) {
    return `${formatCompactNumber(value / 1_000_000_000)} tỷ ₫`
  }

  if (absoluteValue >= 1_000_000) {
    return `${formatCompactNumber(value / 1_000_000)} tr ₫`
  }

  if (absoluteValue >= 1_000) {
    return `${formatCompactNumber(value / 1_000)}k ₫`
  }

  return `${formatCompactNumber(value)} ₫`
}
