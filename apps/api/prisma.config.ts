import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'prisma/config'

const envPath = path.resolve('.env')

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath)
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
  },
})
