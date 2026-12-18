import { randomInt, randomUUID } from 'crypto'
import path from 'path'

export const generateOTP = () => {
  return String(randomInt(100000, 1000000))
}

export const generateRandomFilename = (filename: string) => {
  const ext = path.extname(filename)
  return `${randomUUID()}${ext}`
}

export const isPrismaErrorCode = (error: unknown, code: string) => {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === code
}

export const isConstraintError = (error: unknown, constraintName: string) => {
  return error instanceof Error && error.message.includes(constraintName)
}
