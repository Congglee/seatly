import { createHmac, timingSafeEqual } from 'node:crypto'

export const SEPAY_WEBHOOK_TOLERANCE_SECONDS = 300

const TIMESTAMP_PATTERN = /^\d+$/
const SIGNATURE_PATTERN = /^sha256=[0-9a-f]{64}$/i

export const signSepayWebhook = (rawBody: Buffer | string, timestamp: string | number, secret: string) =>
  `sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex')}`

export const verifySepaySignature = (params: {
  rawBody: Buffer | null | undefined
  signature: string | undefined
  timestamp: string | undefined
  secret: string
  nowSeconds?: number
}) => {
  const { rawBody, signature, timestamp, secret } = params

  if (!rawBody || !signature || !timestamp) {
    return false
  }

  if (!TIMESTAMP_PATTERN.test(timestamp) || !SIGNATURE_PATTERN.test(signature)) {
    return false
  }

  const timestampSeconds = Number(timestamp)

  if (
    !Number.isSafeInteger(timestampSeconds) ||
    Math.abs((params.nowSeconds ?? Math.floor(Date.now() / 1000)) - timestampSeconds) > SEPAY_WEBHOOK_TOLERANCE_SECONDS
  ) {
    return false
  }

  const expected = Buffer.from(signSepayWebhook(rawBody, timestamp, secret), 'utf8')
  const received = Buffer.from(signature.toLowerCase(), 'utf8')

  return expected.length === received.length && timingSafeEqual(expected, received)
}

export const verifySepayApiKey = (authorization: string | undefined, apiKey: string) => {
  if (!authorization) {
    return false
  }

  const match = /^(?:Apikey|Bearer)\s+(.+)$/i.exec(authorization.trim())

  if (!match || !apiKey) {
    return false
  }

  const expected = Buffer.from(apiKey, 'utf8')
  const received = Buffer.from(match[1], 'utf8')

  return expected.length === received.length && timingSafeEqual(expected, received)
}
