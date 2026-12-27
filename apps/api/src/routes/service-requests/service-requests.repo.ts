import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { isPrismaErrorCode } from '../../shared/helpers'
import { PrismaService } from '../../shared/services/prisma.service'
import { ServiceRequestDomainError } from './service-requests.error'
import type { ServiceRequestStatus, ServiceRequestType } from './service-requests.model'

const serviceRequestInclude = {
  acknowledgedByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
  closedByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
} as const

const staffSessionSelect = {
  select: {
    id: true,
    status: true,
    tableId: true,
    guestDisplayName: true,
    openedAt: true,
    table: {
      select: {
        name: true,
      },
    },
  },
} as const

const staffServiceRequestInclude = {
  ...serviceRequestInclude,
  session: staffSessionSelect,
  tab: {
    select: {
      id: true,
      number: true,
      label: true,
      status: true,
    },
  },
} as const

export type ServiceRequestRecord = Prisma.ServiceRequestGetPayload<{
  include: typeof serviceRequestInclude
}>

export type StaffServiceRequestRecord = Prisma.ServiceRequestGetPayload<{
  include: typeof staffServiceRequestInclude
}>

type StaffServiceRequestStatus = Extract<ServiceRequestStatus, 'ACKNOWLEDGED' | 'DONE' | 'CANCELLED'>

@Injectable()
export class ServiceRequestsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findTabForRequest(tabId: string) {
    return this.prismaService.billTab.findUnique({
      where: {
        id: tabId,
      },
      include: {
        session: {
          include: {
            restaurant: {
              select: {
                status: true,
              },
            },
          },
        },
      },
    })
  }

  findGuestRequests(params: { sessionId: string; tabId: string }) {
    return this.prismaService.serviceRequest.findMany({
      where: {
        sessionId: params.sessionId,
        OR: [{ type: 'CALL_STAFF' }, { tabId: params.tabId }],
      },
      include: serviceRequestInclude,
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
    })
  }

  async createGuestRequest(tabId: string, type: ServiceRequestType) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const tabRef = await tx.billTab.findUnique({
          where: {
            id: tabId,
          },
          select: {
            id: true,
            sessionId: true,
          },
        })

        if (!tabRef) {
          throw new ServiceRequestDomainError('TAB_NOT_FOUND')
        }

        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions WHERE id = ${tabRef.sessionId}::uuid FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new ServiceRequestDomainError('SESSION_NOT_FOUND')
        }

        const tab = await tx.billTab.findUnique({
          where: {
            id: tabId,
          },
          include: {
            session: {
              include: {
                restaurant: {
                  select: {
                    status: true,
                  },
                },
              },
            },
          },
        })

        if (!tab) {
          throw new ServiceRequestDomainError('TAB_NOT_FOUND')
        }

        if (tab.session.restaurant.status !== 'ACTIVE') {
          throw new ServiceRequestDomainError('RESTAURANT_SUSPENDED')
        }

        if (tab.session.status !== 'OPEN') {
          throw new ServiceRequestDomainError('SESSION_CLOSED')
        }

        if (tab.status !== 'OPEN') {
          throw new ServiceRequestDomainError('TAB_CLOSED')
        }

        const existing = await tx.serviceRequest.findFirst({
          where: {
            sessionId: tab.sessionId,
            ...(type === 'CALL_STAFF' ? { tabId: null } : { tabId: tab.id }),
            type,
            status: {
              in: ['PENDING', 'ACKNOWLEDGED'],
            },
          },
          include: serviceRequestInclude,
        })

        if (existing) {
          return { request: existing, created: false }
        }

        const request = await tx.serviceRequest.create({
          data: {
            restaurantId: tab.restaurantId,
            sessionId: tab.sessionId,
            tabId: type === 'REQUEST_BILL' ? tab.id : null,
            type,
          },
          include: serviceRequestInclude,
        })

        return { request, created: true }
      })
    } catch (error) {
      if (error instanceof ServiceRequestDomainError) {
        throw error
      }

      if (isPrismaErrorCode(error, 'P2002')) {
        const tab = await this.prismaService.billTab.findUnique({
          where: { id: tabId },
          select: { id: true, sessionId: true },
        })

        if (tab) {
          const existing = await this.prismaService.serviceRequest.findFirst({
            where: {
              sessionId: tab.sessionId,
              ...(type === 'CALL_STAFF' ? { tabId: null } : { tabId: tab.id }),
              type,
              status: {
                in: ['PENDING', 'ACKNOWLEDGED'],
              },
            },
            include: serviceRequestInclude,
          })

          if (existing) {
            return { request: existing, created: false }
          }
        }
      }

      throw error
    }
  }

  async cancelGuestRequest(tabId: string, requestId: string) {
    return this.prismaService.$transaction(async (tx) => {
      const tabRef = await tx.billTab.findUnique({
        where: {
          id: tabId,
        },
        select: {
          id: true,
          sessionId: true,
        },
      })

      if (!tabRef) {
        throw new ServiceRequestDomainError('TAB_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${tabRef.sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new ServiceRequestDomainError('SESSION_NOT_FOUND')
      }

      const tab = await tx.billTab.findUnique({
        where: {
          id: tabId,
        },
        select: {
          id: true,
          sessionId: true,
          restaurantId: true,
          status: true,
          session: {
            select: {
              status: true,
              restaurant: {
                select: {
                  status: true,
                },
              },
            },
          },
        },
      })

      if (!tab) {
        throw new ServiceRequestDomainError('TAB_NOT_FOUND')
      }

      if (tab.session.restaurant.status !== 'ACTIVE') {
        throw new ServiceRequestDomainError('RESTAURANT_SUSPENDED')
      }

      if (tab.session.status !== 'OPEN') {
        throw new ServiceRequestDomainError('SESSION_CLOSED')
      }

      if (tab.status !== 'OPEN') {
        throw new ServiceRequestDomainError('TAB_CLOSED')
      }

      const lockedRequests = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM service_requests
        WHERE id = ${requestId}::uuid
          AND session_id = ${tab.sessionId}::uuid
          AND restaurant_id = ${tab.restaurantId}::uuid
          AND (type = 'CALL_STAFF' OR tab_id = ${tab.id}::uuid)
        FOR UPDATE
      `

      if (lockedRequests.length === 0) {
        throw new ServiceRequestDomainError('REQUEST_NOT_FOUND')
      }

      const request = await tx.serviceRequest.findUniqueOrThrow({
        where: {
          id: requestId,
        },
        include: serviceRequestInclude,
      })

      if (request.status !== 'PENDING') {
        throw new ServiceRequestDomainError('REQUEST_STATUS_CONFLICT')
      }

      const updated = await tx.serviceRequest.update({
        where: {
          id: request.id,
        },
        data: {
          status: 'CANCELLED',
          closedAt: new Date(),
          closedByMembershipId: null,
        },
        include: serviceRequestInclude,
      })

      return { request: updated, fromStatus: request.status }
    })
  }

  findStaffRequests(restaurantId: string) {
    return this.prismaService.serviceRequest.findMany({
      where: {
        restaurantId,
        status: {
          in: ['PENDING', 'ACKNOWLEDGED'],
        },
        session: {
          status: 'OPEN',
        },
      },
      include: staffServiceRequestInclude,
      orderBy: {
        createdAt: 'asc',
      },
      take: 100,
    })
  }

  async updateStaffRequestStatus(params: {
    restaurantId: string
    requestId: string
    membershipId: string
    status: StaffServiceRequestStatus
  }) {
    return this.prismaService.$transaction(async (tx) => {
      const existing = await tx.serviceRequest.findFirst({
        where: {
          id: params.requestId,
          restaurantId: params.restaurantId,
        },
        select: {
          id: true,
          sessionId: true,
        },
      })

      if (!existing) {
        throw new ServiceRequestDomainError('REQUEST_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${existing.sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new ServiceRequestDomainError('SESSION_NOT_FOUND')
      }

      const session = await tx.session.findUnique({
        where: {
          id: existing.sessionId,
        },
        select: {
          status: true,
        },
      })

      if (!session) {
        throw new ServiceRequestDomainError('SESSION_NOT_FOUND')
      }

      if (session.status !== 'OPEN') {
        throw new ServiceRequestDomainError('SESSION_CLOSED')
      }

      const lockedRequests = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM service_requests
        WHERE id = ${params.requestId}::uuid
          AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedRequests.length === 0) {
        throw new ServiceRequestDomainError('REQUEST_NOT_FOUND')
      }

      const request = await tx.serviceRequest.findFirst({
        where: {
          id: params.requestId,
          restaurantId: params.restaurantId,
        },
        include: serviceRequestInclude,
      })

      if (!request) {
        throw new ServiceRequestDomainError('REQUEST_NOT_FOUND')
      }

      const occurredAt = new Date()

      if (params.status === 'ACKNOWLEDGED') {
        if (request.status !== 'PENDING') {
          throw new ServiceRequestDomainError('REQUEST_STATUS_CONFLICT')
        }

        const updated = await tx.serviceRequest.update({
          where: {
            id: request.id,
          },
          data: {
            status: 'ACKNOWLEDGED',
            acknowledgedAt: occurredAt,
            acknowledgedByMembershipId: params.membershipId,
          },
          include: staffServiceRequestInclude,
        })

        return { request: updated, fromStatus: request.status }
      }

      if (request.status !== 'ACKNOWLEDGED') {
        throw new ServiceRequestDomainError('REQUEST_STATUS_CONFLICT')
      }

      const updated = await tx.serviceRequest.update({
        where: {
          id: request.id,
        },
        data: {
          status: params.status,
          closedAt: occurredAt,
          closedByMembershipId: params.membershipId,
        },
        include: staffServiceRequestInclude,
      })

      return { request: updated, fromStatus: request.status }
    })
  }
}
