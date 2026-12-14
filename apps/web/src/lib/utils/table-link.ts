export const getTableLink = ({ token, tableNumber }: { token: string; tableNumber: number }) => {
  const baseUrl = process.env.NEXT_PUBLIC_URL ?? ''
  return `${baseUrl}/tables/${tableNumber}?token=${token}`
}
