import { z } from 'zod'

const envConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_API_URL: z.string().url('NEXT_PUBLIC_API_URL must be a valid URL'),
  NEXT_PUBLIC_APP_URL: z.string().url('NEXT_PUBLIC_APP_URL must be a valid URL'),
})

const parsedEnv = envConfigSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
})

if (!parsedEnv.success) {
  console.error('The values declared in the environment are invalid.')
  console.error(parsedEnv.error)
  throw new Error('Invalid environment configuration')
}

const envConfig = parsedEnv.data

export type EnvConfig = z.infer<typeof envConfigSchema>

export default envConfig
