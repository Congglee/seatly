import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'

export const TableNotFoundException = new NotFoundException('Error.TableNotFound')
export const TableNameExistsException = new ConflictException('Error.TableNameExists')
export const TableStatusForbiddenException = new ForbiddenException('Error.TableStatusForbidden')
export const TableHasOpenSessionException = new ConflictException('Error.TableHasOpenSession')
