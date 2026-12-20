import { createHash } from 'node:crypto'

export interface BillFingerprintItem {
  id: string
  quantity: number
  unitPriceVnd: number
}

export const buildBillFingerprint = (items: BillFingerprintItem[]) =>
  createHash('sha256')
    .update(
      JSON.stringify(
        items
          .map((item) => [item.id, item.quantity, item.unitPriceVnd])
          .sort((left, right) => String(left[0]).localeCompare(String(right[0]))),
      ),
    )
    .digest('hex')

export const buildTransferCode = (randomHex: string) => `SQ${randomHex.toUpperCase().slice(0, 12)}`
