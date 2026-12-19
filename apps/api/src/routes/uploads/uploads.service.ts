import { Injectable } from '@nestjs/common'
import { UTApi, UTFile } from 'uploadthing/server'
import envConfig from '../../shared/config'
import { generateRandomFilename } from '../../shared/helpers'
import {
  UploadFileRequiredException,
  UploadFileTooLargeException,
  UploadFileTypeInvalidException,
  UploadStorageFailedException,
  UploadStorageNotConfiguredException,
} from './uploads.error'
import { MAX_MENU_IMAGE_SIZE } from './uploads.model'

const IMAGE_SIGNATURES = [
  {
    contentType: 'image/jpeg',
    extension: '.jpg',
    matches: (buffer: Buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  {
    contentType: 'image/png',
    extension: '.png',
    matches: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a,
  },
  {
    contentType: 'image/webp',
    extension: '.webp',
    matches: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP',
  },
] as const

@Injectable()
export class UploadsService {
  private utapi: UTApi | null = null

  private getClient() {
    if (!envConfig.UPLOADTHING_TOKEN) {
      throw UploadStorageNotConfiguredException
    }

    if (!this.utapi) {
      this.utapi = new UTApi({ token: envConfig.UPLOADTHING_TOKEN })
    }

    return this.utapi
  }

  async uploadMenuImage(file: Express.Multer.File | undefined) {
    if (!file) {
      throw UploadFileRequiredException
    }

    if (file.size > MAX_MENU_IMAGE_SIZE) {
      throw UploadFileTooLargeException
    }

    const imageType = IMAGE_SIGNATURES.find((signature) => signature.matches(file.buffer))

    if (!imageType) {
      throw UploadFileTypeInvalidException
    }

    const filename = generateRandomFilename(`menu-image${imageType.extension}`)
    const uploadFile = new UTFile([new Uint8Array(file.buffer)], filename, { type: imageType.contentType })
    const uploaded = await this.getClient()
      .uploadFiles(uploadFile)
      .catch(() => null)

    if (!uploaded || uploaded.error || !uploaded.data) {
      throw UploadStorageFailedException
    }

    return {
      url: uploaded.data.ufsUrl,
      key: uploaded.data.key,
      name: uploaded.data.name,
      size: uploaded.data.size,
    }
  }
}
