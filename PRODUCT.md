# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Seatly supports one family restaurant at one location. Four groups share the work of serving a table:

- **Diners (`Guest`)** scan the table’s QR code to browse and order without an account. When a table is shared by more than one group, each group joins or opens its own payment tab. Diners can order more, check which dishes are in progress, call a server, or ask for their tab’s bill.
- **Kitchen staff (`Kitchen`)** see the active queue and recently completed items. They use due times, quantities, options, and notes to decide what to cook next. They can accept items, reject unavailable dishes, and mark food ready for pickup.
- **Servers (`Employee`)** cover several tables, respond to requests, deliver dishes, and collect payment. They can update dishes and tables within their permissions.
- **The owner (`Owner`)** manages the menu, tables, and receiving account, reviews changes and usage limits, and can step in to cook or serve. At closing time, the owner checks daily revenue against the money received.

## Product Purpose

During a busy meal, a table may order again while the kitchen is still making earlier dishes. Seatly shows each person what the table ordered, what still needs attention, and what the restaurant has collected, according to their role.

A complete sample flow should take one table from its first QR scan through two rounds of orders, preparation, delivery, payment, and release. The owner should be able to verify the exact change in daily revenue. Separate sample restaurants are used to test data isolation.

## Positioning

Seatly organizes service around a **table session** with one or more **payment tabs**. Diners can order from separate phones over several rounds; people eating together share a tab and pay one bill, while different groups at the same table can open separate tabs and pay separately.

For example, table 6 orders two rice dishes on “Nhóm 1”. Another diner in the same group joins that tab and orders tea; both rounds stay on the group’s bill. If a second, unrelated group shares table 6, it creates “Nhóm 2” with its own bill instead of joining the first tab.

## Operating Context

The [reference scenario](.zen/knowledge/domain/context-seatly-business.md) assumes 15–30 tables, 3–6 servers, 1–2 kitchen workers, and visits of 30–60 minutes. The specific restaurant and field observations remain unconfirmed. The main sample restaurant has 10 tables.

Two distinctions matter during a rush. A `READY` dish still needs a server to deliver it and mark it `SERVED`. A diner can report a transfer before anyone has verified that the money reached the restaurant.

## Capabilities and Constraints

- **Accounts and tables.** Each staff account belongs to the restaurant and has one role. A table has a static QR code and at most one open table session. Later scans choose an open payment tab or create a new one; they are never silently merged into the first tab. Diners do not need accounts. Each device belongs to one tab.
- **Menu.** Each dish has a category, price, preparation time, and availability. Options do not change the price. Hiding a dish or deactivating a table preserves its history.
- **Ordering.** Each submission creates an `OrderBatch` that groups items for display. The batch has no status of its own. Each item belongs to exactly one payment tab and keeps its name, price, options, and notes as submitted, even if the menu changes later. Diners see and cancel only items in their own tab; staff can move items or a whole batch between two open tabs with a move history.
- **Kitchen and service.** Track status, history, and due time per item. Diners can cancel an item only while it is `PENDING`. Exclude canceled and rejected items from that tab’s bill. `CALL_STAFF` requests belong to the table session; `REQUEST_BILL` requests belong to one tab.
- **Manual checkout.** Staff review unserved items and decide whether to cancel or charge for each one for a tab. Only an `Owner` or `Employee` can confirm cash or VietQR after checking the amount received. A tab can have at most one confirmed payment. A tab closes on payment or when recorded as abandoned; the table session closes when its last tab closes.
- **Reconciliation.** Record the amount received and require a reason for any shortfall or overpayment. Confirmation closes the tab (and the session when it is the last tab), frees the table on session close, and counts the amount received toward revenue on the confirmation date in `Asia/Ho_Chi_Minh`. If diners leave without paying, retain the tab bill and report it separately.

**SePay reconciliation.** [SePay webhook reconciliation](.zen/knowledge/domain/use-cases-core-flows.md#uc-09--tự-động-đối-soát-chuyển-khoản-qua-sepay) is implemented and disabled by default. When configured, it verifies the source of each transfer notification and matches the incoming funds to the receiving account, open tab, active QR version, that tab’s current bill, exact amount, and delivery state. Repeated notifications never add revenue twice. A transfer that does not match one tab goes to review.

At table 6, a transfer for one tab can match while the rice is still cooking. Seatly keeps the table and that tab occupied, pauses new orders for that tab across its devices, and notifies staff; other tabs at the table continue normally. Diners can still track their dishes and call a server. Reporting a transfer alone does not pause ordering.

When the server marks the final billable dish `SERVED`, Seatly automatically rechecks the transfer and settles once if everything still matches. If the bill changed or another transfer arrived, staff see a warning. Only the owner can review and resolve exceptions, with a reason, from `/manage/payment-reviews`. Servers keep their ordinary manual checkout rights. See [decisions D-039 through D-043](.zen/knowledge/domain/decisions-business-log.md#quyết-định-ngày-21122026). QR generation uses a real VietQR EMV payload; automated SePay reconciliation still needs a receiving bank account, a public webhook endpoint, and either a webhook secret or API key.

The owner-only reconciliation page keeps the `/manage/payment-reviews` route and now shows a date-range summary plus a unified ledger of confirmed payments, unsettled bank transactions, and payment QR states. It supports type/status filters, search by QR or payment reference, table, guest, or bank transaction ID, and cursor pagination. QR expiry is not time-based yet; `Hết hiệu lực` reflects `invalidatedAt`.

Cashier shift reconciliation is implemented for one shared open shift per restaurant. `Owner` or `Employee` can open a shift; the opener or `Owner` can close it. Shift totals count confirmed payments by `confirmedAt`: cash revenue and expected cash in drawer, transfer revenue, revenue total, counted cash, and any difference with a required reason. SePay transfers still waiting for service or owner review that were received during the current shift are not counted in the closed snapshot; the shift screen shows them separately and warns that they will count toward the shift open when payment is confirmed. An open shift that crosses a Vietnam calendar day or stays open for 16 hours is marked overdue and warns staff in the shift card and close dialog; it is never closed automatically and still blocks opening another shift until the opener or `Owner` closes it. Closed shifts spanning two or more Vietnam calendar days include a per-day revenue breakdown. The scope excludes public restaurant registration, platform moderation, subscriptions, internal wallets, multi-branch management, table merging, splitting a single item across payers, moving one tab to another table, guest accounts, refunds, disputes, reservations, delivery, inventory, cost accounting, and printer or POS integrations.

## Evidence on Hand

The [guest menu](apps/web/src/app/guest/menu/guest-menu-view.tsx) loads the session and menu through API queries, submits order batches, and pauses ordering when a matched transfer is waiting for delivery. The [API service-flow test](apps/api/test/service-flow.e2e-spec.ts) covers ordering, kitchen updates, delivery, a service request, cash settlement, and the owner's revenue report. The [checkout tests](apps/api/test/checkout.e2e-spec.ts) cover manual VietQR handling, bill changes, signed SePay webhook reconciliation (waiting deliveries, owner reviews, no double collection, ordering locks), cashier-shift pending-transfer warnings, and confirmation timestamps after concurrent lock waits. These checks use synthetic fixtures and signed mock deliveries; the integration was also verified with real transfer notifications and a receiving account in local development and staging. Staging was verified with a real 5,000 VND transfer that auto-settled and closed the session; production received a real webhook retry and stored a review exception that the owner dismissed, with no matched production transfer verified yet. Development, staging, and production are deployed with migrations applied before this documentation and shift-alignment change.

## Product Principles

1. **Keep the table in view.** Anyone adding items or settling a bill should be able to tell which table and session they are acting on.
2. **Make the next handoff clear.** When the kitchen finishes a dish, the server needs its name and destination. The diner needs to know it is awaiting delivery.
3. **Preserve what diners ordered.** Use the submitted price and options whenever someone reviews an item so diners, cooks, and servers work from the same record.
4. **Distinguish the amount due from the amount received.** When they differ, show both figures and the reason to the person reconciling the bill.
