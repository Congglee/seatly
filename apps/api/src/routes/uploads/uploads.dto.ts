import { createZodDto } from 'nestjs-zod'
import { uploadImageResSchema } from './uploads.model'

export class UploadImageResDTO extends createZodDto(uploadImageResSchema) {}
