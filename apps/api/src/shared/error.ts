import {
  BadGatewayException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common'

export const NotFoundRecordException = new NotFoundException('Error.NotFound')

export const InvalidPasswordException = new UnprocessableEntityException([
  {
    message: 'Error.InvalidPassword',
    path: 'password',
  },
])

export const VersionConflictException = new ConflictException('Error.VersionConflict')

export const MailNotConfiguredException = new ServiceUnavailableException('Error.MailNotConfigured')
export const MailSendFailedException = new BadGatewayException('Error.MailSendFailed')
