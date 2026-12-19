import {
  BadGatewayException,
  BadRequestException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common'

export const UploadFileRequiredException = new BadRequestException('Error.UploadFileRequired')
export const UploadFileTypeInvalidException = new BadRequestException('Error.UploadFileTypeInvalid')
export const UploadFileTooLargeException = new PayloadTooLargeException('Error.UploadFileTooLarge')
export const UploadStorageNotConfiguredException = new ServiceUnavailableException('Error.UploadStorageNotConfigured')
export const UploadStorageFailedException = new BadGatewayException('Error.UploadStorageFailed')
