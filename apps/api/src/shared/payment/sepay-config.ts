export interface SepayRuntimeConfig {
  restaurantId: string
  webhookSecret: string | null
  apiKey: string | null
  gateway: string
  bankBin: string
}

export type SepayConfigResult =
  { ok: true; config: SepayRuntimeConfig } | { ok: false; code: 'SEPAY_DISABLED' | 'SEPAY_CONFIG_INVALID' }

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BANK_BIN_PATTERN = /^\d{6}$/

export const normalizeGateway = (value: string) => value.trim().toLowerCase()

export const readSepayConfig = (env: NodeJS.ProcessEnv = process.env): SepayConfigResult => {
  const enabled = env.SEPAY_ENABLED?.trim().toLowerCase()

  if (enabled !== 'true' && enabled !== '1') {
    return { ok: false, code: 'SEPAY_DISABLED' }
  }

  const restaurantId = env.SEPAY_RESTAURANT_ID?.trim() ?? ''
  const configuredWebhookSecret = env.SEPAY_WEBHOOK_SECRET?.trim() || null
  const apiKey = env.SEPAY_API_KEY?.trim() || env.PAYMENT_API_KEY?.trim() || null
  const gateway = env.SEPAY_GATEWAY?.trim() || env.SEPAY_EXPECTED_GATEWAY?.trim() || ''
  const bankBin = env.SEPAY_BANK_BIN?.trim() ?? ''

  if (
    !UUID_PATTERN.test(restaurantId) ||
    (configuredWebhookSecret !== null && configuredWebhookSecret.length < 16) ||
    (configuredWebhookSecret === null && !apiKey) ||
    gateway.length === 0 ||
    !BANK_BIN_PATTERN.test(bankBin)
  ) {
    return { ok: false, code: 'SEPAY_CONFIG_INVALID' }
  }

  return {
    ok: true,
    config: {
      restaurantId,
      webhookSecret: configuredWebhookSecret,
      apiKey,
      gateway,
      bankBin,
    },
  }
}
