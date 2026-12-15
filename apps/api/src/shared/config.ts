import fs from 'fs'
import path from 'path'
import { z } from 'zod'

const envPath = path.resolve('.env')

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath)
}

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production', 'staging']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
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
