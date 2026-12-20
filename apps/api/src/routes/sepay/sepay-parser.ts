export interface ParsedSepayPayload {
  providerTransactionId: bigint
  gateway: string
  transactionDate: string
  occurredAt: Date
  accountNumber: string
  subAccount: string
  code: string | null
  content: string
  transferType: 'in' | 'out'
  amountVnd: bigint
}

const MAX_BIGINT = 9223372036854775807n
const AMOUNT_LIMIT = BigInt(Number.MAX_SAFE_INTEGER)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const parseBigIntValue = (value: unknown) => {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value <= 0) return null

    return BigInt(value)
  }

  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = BigInt(value.trim())
    return parsed > 0n && parsed <= MAX_BIGINT ? parsed : null
  }

  return null
}

const parseTransactionDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) {
    return null
  }

  const parsed = new Date(`${value.replace(' ', 'T')}+07:00`)

  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export const isSepayTestPayload = (body: unknown) =>
  isRecord(body) && body.id === 0 && body.gateway === 'SePay' && body.transferType === 'in'

export const parseSepayPayload = (body: unknown): ParsedSepayPayload | null => {
  if (!isRecord(body)) return null

  const providerTransactionId = parseBigIntValue(body.id)
  const amountVnd = parseBigIntValue(body.transferAmount)
  const gateway = typeof body.gateway === 'string' ? body.gateway.trim() : ''
  const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim() : ''
  const subAccount = typeof body.subAccount === 'string' ? body.subAccount.trim() : ''
  const content = typeof body.content === 'string' ? body.content : ''
  const transactionDate = typeof body.transactionDate === 'string' ? body.transactionDate.trim() : ''
  const occurredAt = parseTransactionDate(transactionDate)
  const transferType = body.transferType === 'in' || body.transferType === 'out' ? body.transferType : null
  const rawCode = typeof body.code === 'string' ? body.code.trim() : body.code === null ? null : undefined

  if (
    !providerTransactionId ||
    !amountVnd ||
    amountVnd > AMOUNT_LIMIT ||
    !gateway ||
    gateway.length > 120 ||
    !/^\d{6,19}$/.test(accountNumber) ||
    subAccount.length > 120 ||
    content.length > 4096 ||
    !occurredAt ||
    !transferType ||
    rawCode === undefined ||
    (rawCode !== null && rawCode.length > 64)
  ) {
    return null
  }

  return {
    providerTransactionId,
    gateway,
    transactionDate,
    occurredAt,
    accountNumber,
    subAccount,
    code: rawCode,
    content,
    transferType,
    amountVnd,
  }
}

export const extractTransferCode = (content: string) => {
  const matches = content.toUpperCase().matchAll(/(?<![A-Z0-9])SQ[0-9A-F]{12}(?![A-Z0-9])/g)
  const uniqueCodes = [...new Set(Array.from(matches, (match) => match[0]))]

  return {
    uniqueCode: uniqueCodes.length === 1 ? uniqueCodes[0] : null,
    isAmbiguous: uniqueCodes.length > 1,
  }
}

export const normalizeTransferCodeField = (code: string | null) => {
  if (!code) return null

  const normalized = code.trim().toUpperCase()
  return /^SQ[0-9A-F]{12}$/.test(normalized) ? normalized : null
}
