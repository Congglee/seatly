const CRC16_POLYNOMIAL = 0x1021
const CRC16_INITIAL = 0xffff

const toTlv = (tag: string, value: string) => `${tag}${value.length.toString().padStart(2, '0')}${value}`

const parseTlv = (value: string) => {
  const result = new Map<string, string>()
  let index = 0

  while (index < value.length) {
    if (index + 4 > value.length) return null

    const tag = value.slice(index, index + 2)
    const lengthText = value.slice(index + 2, index + 4)

    if (!/^\d{2}$/.test(lengthText)) return null

    const length = Number(lengthText)
    const start = index + 4
    const end = start + length

    if (end > value.length) return null

    result.set(tag, value.slice(start, end))
    index = end
  }

  return result
}

export const parseVietQrBeneficiary = (payload: string) => {
  const topLevel = parseTlv(payload)

  if (!topLevel) return null

  const merchant = topLevel.get('38')
  const merchantFields = merchant ? parseTlv(merchant) : null
  const beneficiary = merchantFields?.get('01')
  const beneficiaryFields = beneficiary ? parseTlv(beneficiary) : null

  if (!beneficiaryFields) return null

  const bankBin = beneficiaryFields.get('00')
  const accountNumber = beneficiaryFields.get('01')

  return bankBin && accountNumber ? { bankBin, accountNumber } : null
}

const crc16CcittFalse = (value: string) => {
  let crc = CRC16_INITIAL

  for (const byte of Buffer.from(value, 'utf8')) {
    crc ^= byte << 8

    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ CRC16_POLYNOMIAL) & 0xffff : (crc << 1) & 0xffff
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0')
}

const normalizeMerchantName = (value: string) => {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'D')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()

  return (normalized || 'SEATLY').slice(0, 25)
}

export const buildVietQrPayload = (params: {
  bankBin: string
  accountNumber: string
  accountHolderName: string
  amountVnd: number
  paymentReference: string
}) => {
  const beneficiary = toTlv('00', params.bankBin) + toTlv('01', params.accountNumber)
  const merchantAccount = [toTlv('00', 'A000000727'), toTlv('01', beneficiary), toTlv('02', 'QRIBFTTA')].join('')

  const additionalData = toTlv('08', params.paymentReference.slice(0, 25))

  const body = [
    toTlv('00', '01'),
    toTlv('01', '12'),
    toTlv('38', merchantAccount),
    toTlv('52', '0000'),
    toTlv('53', '704'),
    toTlv('54', String(params.amountVnd)),
    toTlv('58', 'VN'),
    toTlv('59', normalizeMerchantName(params.accountHolderName)),
    toTlv('60', 'HANOI'),
    toTlv('62', additionalData),
  ].join('')

  const payloadWithoutCrc = `${body}6304`

  return `${payloadWithoutCrc}${crc16CcittFalse(payloadWithoutCrc)}`
}
