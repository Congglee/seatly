import { z } from 'zod'

export const uploadImageResSchema = z.object({
  url: z.string().url(),
  key: z.string(),
  name: z.string(),
  size: z.number().int().nonnegative(),
})

export type UploadImageResType = z.infer<typeof uploadImageResSchema>
