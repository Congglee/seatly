import { ConflictException, NotFoundException } from '@nestjs/common'

export const AccountNotFoundException = new NotFoundException('Error.AccountNotFound')
export const EmailAlreadyExistsException = new ConflictException('Error.EmailAlreadyExists')
export const CannotModifyOwnAccessException = new ConflictException('Error.CannotModifyOwnAccess')
export const LastActiveOwnerException = new ConflictException('Error.LastOwnerRequired')
export const OwnerAlreadyExistsException = new ConflictException('Error.OwnerAlreadyExists')
