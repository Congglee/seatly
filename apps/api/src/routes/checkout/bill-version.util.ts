import { createHash } from 'node:crypto'

interface BillVersionItem {
  id: string
  quantity: number
  unitPriceVnd: number
  status: string
}

export const buildBillVersion = (items: BillVersionItem[]) =>
  createHash('sha256')
    .update(
      JSON.stringify(
        items
          .map((item) => [item.id, item.quantity, item.unitPriceVnd, item.status])
          .sort((left, right) => String(left[0]).localeCompare(String(right[0]))),
      ),
    )
    .digest('hex')
