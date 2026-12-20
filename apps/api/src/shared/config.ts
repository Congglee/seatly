import fs from 'fs'
import path from 'path'
import { z } from 'zod'

const envPath = path.resolve('.env')

if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmedLine = line.trim()

    if (!trimmedLine || trimmedLine.startsWith('#')) continue

    const separatorIndex = trimmedLine.indexOf('=')

    if (separatorIndex <= 0) continue

    const key = trimmedLine.slice(0, separatorIndex).trim()
    let value = trimmedLine.slice(separatorIndex + 1).trim()

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }

    if (process.env[key] === undefined && value) {
      process.env[key] = value
    }
  }
}

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production', 'staging']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATABASE_URL: z.string().min(1),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  UPLOADTHING_TOKEN: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(1).optional(),
  SEPAY_ENABLED: z.string().optional(),
  SEPAY_RESTAURANT_ID: z.string().optional(),
  SEPAY_WEBHOOK_SECRET: z.string().optional(),
  SEPAY_API_KEY: z.string().optional(),
  PAYMENT_API_KEY: z.string().optional(),
  SEPAY_GATEWAY: z.string().optional(),
  SEPAY_EXPECTED_GATEWAY: z.string().optional(),
  SEPAY_BANK_BIN: z.string().optional(),
})

const configServer = configSchema.safeParse(process.env)

if (!configServer.success) {
  console.error('The values declared in the environment are invalid.')
  console.error(configServer.error)
  throw new Error('Invalid environment configuration')
}

const envConfig = configServer.data

export type EnvConfig = z.infer<typeof configSchema>

export default envConfig
