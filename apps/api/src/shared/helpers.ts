import { randomInt, randomUUID } from 'crypto'
import path from 'path'

export const generateOTP = () => {
  return String(randomInt(100000, 1000000))
}

export const generateRandomFilename = (filename: string) => {
  const ext = path.extname(filename)
  return `${randomUUID()}${ext}`
}
