import { Injectable } from '@nestjs/common'
import { Prisma } from '../../generated/prisma/client'
import { PrismaService } from '../../shared/services/prisma.service'
import type {
  ReconciliationLedgerItemKind,
  ReconciliationLedgerItemType,
  ReconciliationLedgerQueryType,
  ReconciliationLedgerResType,
  ReconciliationLedgerStatus,
} from './reconciliation.model'

interface DateRange {
  startAt: Date
  endAt: Date
}

interface LedgerCursor {
  eventAt: string
  kind: ReconciliationLedgerItemKind
  id: string
}

interface LedgerRow {
  kind: ReconciliationLedgerItemKind
  id: string
  event_at: Date
  status: ReconciliationLedgerStatus
  amount_vnd: bigint | string
  amount_due_vnd: number | null
  amount_received_vnd: number | null
  reconciliation: 'EXACT' | 'UNDERPAID' | 'OVERPAID' | null
  reconciliation_note: string | null
  payment_method: 'CASH' | 'VIETQR' | null
  confirmation_source: 'MANUAL' | 'SEPAY' | null
  confirmed_by_name: string | null
  confirmed_at: Date | null
  transfer_code: string | null
  payment_reference: string | null
  gateway: string | null
  account_last4: string | null
  account_matched: boolean | null
  provider_transaction_id: string | null
  occurred_at: Date | null
  received_at: Date | null
  reason_code: string | null
  waiting_started_at: Date | null
  resolved_at: Date | null
  resolved_by_name: string | null
  resolution_note: string | null
  qr_version: number | null
  qr_created_at: Date | null
  qr_invalidated_at: Date | null
  session_id: string | null
  tab_id: string | null
  tab_label: string | null
  table_name: string | null
  guest_display_name: string | null
  session_status: 'OPEN' | 'CLOSED' | null
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LEDGER_KINDS = new Set<ReconciliationLedgerItemKind>(['PAYMENT', 'BANK_TRANSACTION', 'QR'])

const encodeCursor = (cursor: LedgerCursor) => Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url')

const decodeCursor = (value: string): LedgerCursor | null => {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown

    if (!parsed || typeof parsed !== 'object') return null

    const candidate = parsed as Partial<LedgerCursor>

    if (
      typeof candidate.eventAt !== 'string' ||
      Number.isNaN(Date.parse(candidate.eventAt)) ||
      typeof candidate.kind !== 'string' ||
      !LEDGER_KINDS.has(candidate.kind) ||
      typeof candidate.id !== 'string' ||
      !UUID_PATTERN.test(candidate.id)
    ) {
      return null
    }

    return {
      eventAt: candidate.eventAt,
      kind: candidate.kind,
      id: candidate.id,
    }
  } catch {
    return null
  }
}

const toIso = (value: Date | string | null) => {
  if (!value) return null

  return (value instanceof Date ? value : new Date(value)).toISOString()
}

@Injectable()
export class ReconciliationRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findPaymentsForSummary(restaurantId: string, range: DateRange | null) {
    return this.prismaService.payment.findMany({
      where: {
        restaurantId,
        ...(range
          ? {
              confirmedAt: {
                gte: range.startAt,
                lt: range.endAt,
              },
            }
          : {}),
      },
      select: {
        method: true,
        confirmationSource: true,
        amountDueVnd: true,
        amountReceivedVnd: true,
        reconciliation: true,
      },
    })
  }

  findPendingSepayTransactions(restaurantId: string) {
    return this.prismaService.sepayTransaction.findMany({
      where: {
        restaurantId,
        status: { in: ['WAITING_SERVICE', 'REVIEW'] },
      },
      select: {
        status: true,
        amountVnd: true,
      },
    })
  }

  async findPendingQrs(restaurantId: string) {
    const rows = await this.prismaService.$queryRaw<Array<{ count: number | bigint; amount: bigint | string }>>`
      SELECT
        COUNT(*)::int AS count,
        COALESCE(SUM(q.amount_vnd), 0)::bigint AS amount
      FROM payment_qrs q
      JOIN bill_tabs bt ON bt.id = q.tab_id AND bt.restaurant_id = q.restaurant_id
      JOIN sessions s ON s.id = q.session_id AND s.restaurant_id = q.restaurant_id
      WHERE q.restaurant_id = ${restaurantId}::uuid
        AND q.invalidated_at IS NULL
        AND bt.status = 'OPEN'
        AND s.status = 'OPEN'
        AND NOT EXISTS (
          SELECT 1 FROM payments p
          WHERE p.restaurant_id = q.restaurant_id AND p.tab_id = q.tab_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM sepay_transactions t
          WHERE t.restaurant_id = q.restaurant_id AND t.payment_qr_id = q.id
        )
    `

    const row = rows[0]

    return {
      count: Number(row?.count ?? 0),
      amountVnd: Number(row?.amount ?? 0),
    }
  }

  async findLedger(
    restaurantId: string,
    query: ReconciliationLedgerQueryType,
    range: DateRange | null,
  ): Promise<ReconciliationLedgerResType> {
    const cursor = query.cursor ? decodeCursor(query.cursor) : null

    if (query.cursor && !cursor) {
      return { items: [], nextCursor: null }
    }

    const conditions: Prisma.Sql[] = []

    if (query.kind !== 'ALL') {
      conditions.push(Prisma.sql`l.kind = ${query.kind}`)
    }

    if (query.status !== 'ALL') {
      conditions.push(Prisma.sql`l.status = ${query.status}`)
    }

    if (range) {
      conditions.push(Prisma.sql`l.event_at >= ${range.startAt}`)
      conditions.push(Prisma.sql`l.event_at < ${range.endAt}`)
    }

    const term = query.q?.trim()

    if (term) {
      const pattern = `%${term}%`
      conditions.push(Prisma.sql`(
        COALESCE(l.transfer_code, '') ILIKE ${pattern}
        OR COALESCE(l.payment_reference, '') ILIKE ${pattern}
        OR COALESCE(l.table_name, '') ILIKE ${pattern}
        OR COALESCE(l.guest_display_name, '') ILIKE ${pattern}
        OR COALESCE(l.tab_label, '') ILIKE ${pattern}
        OR COALESCE(l.provider_transaction_id, '') ILIKE ${pattern}
      )`)
    }

    if (cursor) {
      conditions.push(
        Prisma.sql`(l.event_at, l.kind, l.id) < (${new Date(cursor.eventAt)}, ${cursor.kind}, ${cursor.id}::uuid)`,
      )
    }

    const whereSql = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty

    const rows = await this.prismaService.$queryRaw<LedgerRow[]>(Prisma.sql`
      ${this.buildLedgerCte(restaurantId)}
      SELECT l.*
      FROM ledger l
      ${whereSql}
      ORDER BY l.event_at DESC, l.kind DESC, l.id DESC
      LIMIT ${query.limit + 1}
    `)

    const hasMore = rows.length > query.limit
    const page = rows.slice(0, query.limit)
    const lastRow = page[page.length - 1]

    return {
      items: page.map((row) => this.toLedgerItem(row)),
      nextCursor:
        hasMore && lastRow
          ? encodeCursor({
              eventAt: toIso(lastRow.event_at) as string,
              kind: lastRow.kind,
              id: lastRow.id,
            })
          : null,
    }
  }

  private toLedgerItem(row: LedgerRow): ReconciliationLedgerItemType {
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      eventAt: toIso(row.event_at) as string,
      amountVnd: typeof row.amount_vnd === 'bigint' ? row.amount_vnd.toString() : String(row.amount_vnd),
      amountDueVnd: row.amount_due_vnd,
      amountReceivedVnd: row.amount_received_vnd,
      reconciliation: row.reconciliation,
      reconciliationNote: row.reconciliation_note,
      paymentMethod: row.payment_method,
      confirmationSource: row.confirmation_source,
      confirmedByName: row.confirmed_by_name,
      confirmedAt: toIso(row.confirmed_at),
      transferCode: row.transfer_code,
      paymentReference: row.payment_reference,
      gateway: row.gateway,
      accountLast4: row.account_last4,
      accountMatched: row.account_matched,
      providerTransactionId: row.provider_transaction_id,
      occurredAt: toIso(row.occurred_at),
      receivedAt: toIso(row.received_at),
      reasonCode: row.reason_code,
      waitingStartedAt: toIso(row.waiting_started_at),
      resolvedAt: toIso(row.resolved_at),
      resolvedByName: row.resolved_by_name,
      resolutionNote: row.resolution_note,
      qrVersion: row.qr_version,
      qrInvalidatedAt: toIso(row.qr_invalidated_at),
      sessionId: row.session_id,
      tabId: row.tab_id,
      tabLabel: row.tab_label,
      tableName: row.table_name,
      guestDisplayName: row.guest_display_name,
      sessionStatus: row.session_status,
    }
  }

  private buildLedgerCte(restaurantId: string) {
    return Prisma.sql`
      WITH ledger AS (
        SELECT
          'PAYMENT'::text AS kind,
          p.id AS id,
          p.confirmed_at AS event_at,
          'SUCCESS'::text AS status,
          p.amount_received_vnd::bigint AS amount_vnd,
          p.amount_due_vnd AS amount_due_vnd,
          p.amount_received_vnd AS amount_received_vnd,
          p.reconciliation::text AS reconciliation,
          p.reconciliation_note::text AS reconciliation_note,
          p.method::text AS payment_method,
          p.confirmation_source::text AS confirmation_source,
          mu.display_name::text AS confirmed_by_name,
          p.confirmed_at AS confirmed_at,
          t.transfer_code AS transfer_code,
          bt.payment_reference AS payment_reference,
          t.gateway AS gateway,
          t.account_last4 AS account_last4,
          t.account_matched AS account_matched,
          t.provider_transaction_id::text AS provider_transaction_id,
          t.occurred_at AS occurred_at,
          t.received_at AS received_at,
          t.reason_code AS reason_code,
          t.waiting_started_at AS waiting_started_at,
          t.resolved_at AS resolved_at,
          rm.display_name::text AS resolved_by_name,
          t.resolution_note::text AS resolution_note,
          q.version AS qr_version,
          q.created_at AS qr_created_at,
          q.invalidated_at AS qr_invalidated_at,
          s.id AS session_id,
          bt.id AS tab_id,
          bt.label AS tab_label,
          dt.name AS table_name,
          s.guest_display_name AS guest_display_name,
          s.status::text AS session_status
        FROM payments p
        JOIN sessions s ON s.id = p.session_id AND s.restaurant_id = p.restaurant_id
        JOIN bill_tabs bt ON bt.id = p.tab_id AND bt.restaurant_id = p.restaurant_id
        JOIN dining_tables dt ON dt.id = s.table_id AND dt.restaurant_id = s.restaurant_id
        LEFT JOIN sepay_transactions t ON t.id = p.sepay_transaction_id AND t.restaurant_id = p.restaurant_id
        LEFT JOIN payment_qrs q ON q.id = t.payment_qr_id AND q.restaurant_id = p.restaurant_id
        LEFT JOIN memberships cm ON cm.id = p.confirmed_by_membership_id AND cm.restaurant_id = p.restaurant_id
        LEFT JOIN users mu ON mu.id = cm.user_id
        LEFT JOIN memberships rmbr ON rmbr.id = t.resolved_by_membership_id AND rmbr.restaurant_id = p.restaurant_id
        LEFT JOIN users rm ON rm.id = rmbr.user_id
        WHERE p.restaurant_id = ${restaurantId}::uuid

        UNION ALL

        SELECT
          'BANK_TRANSACTION'::text AS kind,
          t.id AS id,
          t.received_at AS event_at,
          CASE WHEN t.status = 'APPLIED' THEN 'SUCCESS' ELSE t.status::text END AS status,
          t.amount_vnd AS amount_vnd,
          NULL::integer AS amount_due_vnd,
          NULL::integer AS amount_received_vnd,
          NULL::text AS reconciliation,
          NULL::text AS reconciliation_note,
          NULL::text AS payment_method,
          NULL::text AS confirmation_source,
          NULL::text AS confirmed_by_name,
          NULL::timestamptz AS confirmed_at,
          t.transfer_code AS transfer_code,
          bt.payment_reference AS payment_reference,
          t.gateway AS gateway,
          t.account_last4 AS account_last4,
          t.account_matched AS account_matched,
          t.provider_transaction_id::text AS provider_transaction_id,
          t.occurred_at AS occurred_at,
          t.received_at AS received_at,
          t.reason_code AS reason_code,
          t.waiting_started_at AS waiting_started_at,
          t.resolved_at AS resolved_at,
          rm.display_name::text AS resolved_by_name,
          t.resolution_note::text AS resolution_note,
          q.version AS qr_version,
          q.created_at AS qr_created_at,
          q.invalidated_at AS qr_invalidated_at,
          s.id AS session_id,
          bt.id AS tab_id,
          bt.label AS tab_label,
          dt.name AS table_name,
          s.guest_display_name AS guest_display_name,
          s.status::text AS session_status
        FROM sepay_transactions t
        LEFT JOIN payment_qrs q ON q.id = t.payment_qr_id AND q.restaurant_id = t.restaurant_id
        LEFT JOIN bill_tabs bt ON bt.id = q.tab_id AND bt.restaurant_id = t.restaurant_id
        LEFT JOIN sessions s ON s.id = q.session_id AND s.restaurant_id = t.restaurant_id
        LEFT JOIN dining_tables dt ON dt.id = s.table_id AND dt.restaurant_id = s.restaurant_id
        LEFT JOIN memberships rmbr ON rmbr.id = t.resolved_by_membership_id AND rmbr.restaurant_id = t.restaurant_id
        LEFT JOIN users rm ON rm.id = rmbr.user_id
        WHERE t.restaurant_id = ${restaurantId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM payments p
            WHERE p.restaurant_id = t.restaurant_id AND p.sepay_transaction_id = t.id
          )

        UNION ALL

        SELECT
          'QR'::text AS kind,
          q.id AS id,
          q.created_at AS event_at,
          CASE WHEN s.status = 'OPEN' AND bt.status = 'OPEN' AND q.invalidated_at IS NULL THEN 'PENDING' ELSE 'INVALIDATED' END AS status,
          q.amount_vnd::bigint AS amount_vnd,
          NULL::integer AS amount_due_vnd,
          NULL::integer AS amount_received_vnd,
          NULL::text AS reconciliation,
          NULL::text AS reconciliation_note,
          NULL::text AS payment_method,
          NULL::text AS confirmation_source,
          NULL::text AS confirmed_by_name,
          NULL::timestamptz AS confirmed_at,
          q.transfer_code AS transfer_code,
          bt.payment_reference AS payment_reference,
          NULL::text AS gateway,
          NULL::varchar AS account_last4,
          NULL::boolean AS account_matched,
          NULL::text AS provider_transaction_id,
          NULL::timestamptz AS occurred_at,
          NULL::timestamptz AS received_at,
          NULL::text AS reason_code,
          NULL::timestamptz AS waiting_started_at,
          NULL::timestamptz AS resolved_at,
          NULL::text AS resolved_by_name,
          NULL::text AS resolution_note,
          q.version AS qr_version,
          q.created_at AS qr_created_at,
          q.invalidated_at AS qr_invalidated_at,
          s.id AS session_id,
          bt.id AS tab_id,
          bt.label AS tab_label,
          dt.name AS table_name,
          s.guest_display_name AS guest_display_name,
          s.status::text AS session_status
        FROM payment_qrs q
        JOIN bill_tabs bt ON bt.id = q.tab_id AND bt.restaurant_id = q.restaurant_id
        JOIN sessions s ON s.id = q.session_id AND s.restaurant_id = q.restaurant_id
        JOIN dining_tables dt ON dt.id = s.table_id AND dt.restaurant_id = s.restaurant_id
        WHERE q.restaurant_id = ${restaurantId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM payments p
            WHERE p.restaurant_id = q.restaurant_id AND p.tab_id = q.tab_id
          )
          AND NOT EXISTS (
            SELECT 1 FROM sepay_transactions t
            WHERE t.restaurant_id = q.restaurant_id AND t.payment_qr_id = q.id
          )
      )
    `
  }
}
