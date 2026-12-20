import { Injectable } from '@nestjs/common'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { HashingService } from '../../shared/services/hashing.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { AuditService } from '../audit/audit.service'
import { LimitsService } from '../limits/limits.service'
import {
  AccountNotFoundException,
  CannotModifyOwnAccessException,
  EmailAlreadyExistsException,
  LastActiveOwnerException,
  OwnerAlreadyExistsException,
} from './accounts.error'
import type {
  CreateStaffAccountBodyType,
  StaffAccountType,
  StaffAccountsResType,
  UpdateStaffAccountBodyType,
} from './accounts.model'
import { AccountsRepository, type StaffAccountRecord } from './accounts.repo'

const normalizeAvatarUrl = (value: string | null | undefined) => {
  if (value === undefined) return undefined

  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

const toAccount = (record: StaffAccountRecord): StaffAccountType => ({
  id: record.id,
  userId: record.user.id,
  displayName: record.user.displayName,
  email: record.user.email,
  avatarUrl: record.user.avatarUrl,
  role: record.role,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
})

const toAuditValues = (record: StaffAccountRecord) => ({
  name: record.user.displayName,
  email: record.user.email,
  avatarUrl: record.user.avatarUrl,
  role: record.role,
  status: record.status,
})

@Injectable()
export class AccountsService {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly limitsService: LimitsService,
    private readonly auditService: AuditService,
    private readonly hashingService: HashingService,
  ) {}

  async listAccounts(restaurantId: string): Promise<StaffAccountsResType> {
    const accounts = await this.accountsRepository.findAccountsByRestaurant(restaurantId)
    return { accounts: accounts.map(toAccount) }
  }

  async createAccount(user: AccessTokenPayload, body: CreateStaffAccountBodyType) {
    const passwordHash = await this.hashingService.hash(body.password)

    try {
      const account = await this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
        if (body.role === 'OWNER') {
          const activeOwners = await this.accountsRepository.countActiveOwnersInTransaction(tx, user.restaurantId)

          if (activeOwners > 0) {
            throw OwnerAlreadyExistsException
          }
        }

        if (body.role !== 'OWNER') {
          await this.limitsService.assertCanActivateStaff(tx, user.restaurantId)
        }

        const created = await this.accountsRepository.createAccountInTransaction(tx, {
          restaurantId: user.restaurantId,
          displayName: body.displayName.trim(),
          email: body.email.trim().toLowerCase(),
          avatarUrl: normalizeAvatarUrl(body.avatarUrl) ?? null,
          passwordHash,
          role: body.role,
        })

        await this.auditService.record(tx, {
          restaurantId: user.restaurantId,
          actorMembershipId: user.membershipId,
          actorRole: user.role,
          entityType: 'MEMBERSHIP',
          entityId: created.id,
          action: 'CREATE',
          newValues: toAuditValues(created),
        })

        return created
      })

      return toAccount(account)
    } catch (error) {
      if (isConstraintError(error, 'memberships_one_active_owner')) {
        throw OwnerAlreadyExistsException
      }

      if (isPrismaErrorCode(error, 'P2002') || isConstraintError(error, 'users_email_key')) {
        throw EmailAlreadyExistsException
      }

      throw error
    }
  }

  async updateAccount(user: AccessTokenPayload, id: string, body: UpdateStaffAccountBodyType) {
    const passwordHash = body.password !== undefined ? await this.hashingService.hash(body.password) : undefined

    try {
      const account = await this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
        const existing = await this.accountsRepository.findAccountByIdInTransaction(tx, user.restaurantId, id)

        if (!existing) {
          throw AccountNotFoundException
        }

        const nextDisplayName = body.displayName !== undefined ? body.displayName.trim() : existing.user.displayName
        const nextEmail = body.email !== undefined ? body.email.trim().toLowerCase() : existing.user.email
        const nextAvatarUrl =
          body.avatarUrl !== undefined ? (normalizeAvatarUrl(body.avatarUrl) ?? null) : existing.user.avatarUrl
        const nextRole = body.role ?? existing.role
        const nextStatus = body.status ?? existing.status
        const isSelf = existing.id === user.membershipId

        if (isSelf && (nextRole !== existing.role || nextStatus !== existing.status)) {
          throw CannotModifyOwnAccessException
        }

        const existingIsActiveOwner = existing.role === 'OWNER' && existing.status === 'ACTIVE'
        const nextIsActiveOwner = nextRole === 'OWNER' && nextStatus === 'ACTIVE'

        if (!existingIsActiveOwner && nextIsActiveOwner) {
          const activeOwners = await this.accountsRepository.countActiveOwnersInTransaction(
            tx,
            user.restaurantId,
            existing.id,
          )

          if (activeOwners > 0) {
            throw OwnerAlreadyExistsException
          }
        }

        if (existingIsActiveOwner && !nextIsActiveOwner) {
          const otherActiveOwners = await this.accountsRepository.countActiveOwnersInTransaction(
            tx,
            user.restaurantId,
            existing.id,
          )

          if (otherActiveOwners === 0) {
            throw LastActiveOwnerException
          }
        }

        const existingCountsAsStaff = existing.role !== 'OWNER' && existing.status === 'ACTIVE'
        const nextCountsAsStaff = nextRole !== 'OWNER' && nextStatus === 'ACTIVE'

        if (!existingCountsAsStaff && nextCountsAsStaff) {
          await this.limitsService.assertCanActivateStaff(tx, user.restaurantId)
        }

        const hasProfileChange =
          nextDisplayName !== existing.user.displayName ||
          nextEmail !== existing.user.email ||
          nextAvatarUrl !== existing.user.avatarUrl ||
          nextRole !== existing.role ||
          nextStatus !== existing.status
        const hasPasswordChange = passwordHash !== undefined

        if (!hasProfileChange && !hasPasswordChange) {
          return existing
        }

        const updated = await this.accountsRepository.updateAccountInTransaction(tx, {
          membershipId: existing.id,
          userId: existing.user.id,
          displayName: nextDisplayName,
          email: nextEmail,
          ...(nextAvatarUrl !== existing.user.avatarUrl ? { avatarUrl: nextAvatarUrl } : {}),
          ...(passwordHash !== undefined ? { passwordHash } : {}),
          ...(nextRole !== existing.role ? { role: nextRole } : {}),
          ...(nextStatus !== existing.status ? { status: nextStatus } : {}),
        })

        if (!isSelf && (hasPasswordChange || nextRole !== existing.role || nextStatus !== existing.status)) {
          await this.accountsRepository.revokeRefreshTokensInTransaction(tx, existing.user.id, new Date())
        }

        const oldValues = toAuditValues(existing)
        const newValues = toAuditValues(updated)
        const onlyStatusChanged =
          nextStatus !== existing.status &&
          nextDisplayName === existing.user.displayName &&
          nextEmail === existing.user.email &&
          nextAvatarUrl === existing.user.avatarUrl &&
          nextRole === existing.role &&
          !hasPasswordChange

        if (JSON.stringify(oldValues) !== JSON.stringify(newValues) || hasPasswordChange) {
          await this.auditService.record(tx, {
            restaurantId: user.restaurantId,
            actorMembershipId: user.membershipId,
            actorRole: user.role,
            entityType: 'MEMBERSHIP',
            entityId: existing.id,
            action: onlyStatusChanged ? 'STATUS_CHANGE' : 'UPDATE',
            oldValues,
            newValues,
          })
        }

        return updated
      })

      return toAccount(account)
    } catch (error) {
      if (isConstraintError(error, 'memberships_one_active_owner')) {
        throw OwnerAlreadyExistsException
      }

      if (isPrismaErrorCode(error, 'P2002') || isConstraintError(error, 'users_email_key')) {
        throw EmailAlreadyExistsException
      }

      throw error
    }
  }
}
