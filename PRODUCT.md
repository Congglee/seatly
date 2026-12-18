# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Seatly is a web app for QR ordering and table service at family restaurants, lunch spots, and drink shops. Four groups use it during service:

- **Diners (`Guest`)** scan the table’s QR code to browse and order without an account. They can order more, check which dishes are in progress, call a server, or ask for the bill.
- **Kitchen staff (`Kitchen`)** see the active queue and items recently completed on their shift. They need priority, quantities, options, and notes to decide what to cook next. They can accept items, reject unavailable dishes, and mark food ready for pickup.
- **Servers (`Employee`)** cover several tables, respond to requests, deliver dishes, and collect payment. They can update dishes and tables within their permissions.
- **Restaurant owners (`Owner`)** manage the menu, tables, staff accounts, payment settings, and usage limits. At closing time, they need to reconcile daily revenue with the money they received.

## Product Purpose

Seatly lets diners and staff follow the same table through a meal, from the first QR scan until staff settle the bill and free the table for the next party.

The MVP succeeds when one restaurant can complete that cycle on demo data and verify the day’s revenue. Use **2–3 test restaurants** to verify that each restaurant can access only its own data.

## Positioning

Seatly organizes orders around a **table session**. Diners can order from separate phones over several rounds. The kitchen works on individual items, and the party pays one bill.

For example, table 6 orders two rice dishes. Another diner scans the same code and orders tea. The kitchen sees two rounds, and a server can bring the tea while the rice is still cooking. Both rounds stay on table 6’s bill.

## Operating Context

The [reference restaurant](.zen/knowledge/domain/context-seatly-business.md) has 15–30 tables, 3–6 service staff, and 1–2 kitchen workers. A party typically stays for 30–60 minutes and shares dishes. During lunch and dinner rushes, several tables may order more food while the kitchen is still preparing earlier rounds.

Two handoffs matter during a rush. A dish marked **ready** still needs a server to deliver it. A diner who **reports a transfer** still needs someone at the restaurant to verify receipt.

## Capabilities and Constraints

These are the agreed MVP requirements. For exceptions and exact terminology, use the [business rules](.zen/knowledge/domain/rules-business-rules.md) and [Seatly glossary](.zen/knowledge/glossary-seatly.md).

- **Restaurants and tables.** Each staff account belongs to one restaurant and has one role. A table has a static QR code and at most one open session. Later scans join that session.
- **Menu.** Each dish has a category, price, preparation time, and availability. Options do not change the price. Restaurants never permanently delete dishes or tables.
- **Ordering.** Each submission creates an `OrderBatch` that groups items for display. The batch has no status of its own. Each item keeps its name, price, options, and notes as submitted, even if the menu changes later.
- **Kitchen and service.** Track status, history, due time, and priority per item. Diners can cancel an item only while it is `PENDING`. Exclude canceled and rejected items from the bill.
- **Checkout.** Before closing a session, staff review unserved items and decide whether to cancel or charge for each one. A session has one payment, either cash or VietQR. Only an `Owner` or `Employee` can confirm payment after checking the amount received.
- **Reconciliation.** Record the amount received and require a reason for any shortfall or overpayment. Confirmation closes the session, frees the table, and counts the amount received toward revenue on the confirmation date in `Asia/Ho_Chi_Minh`. If diners leave without paying, retain the bill and report it separately.

The MVP excludes table merging, split bills, reservations, delivery, multi-branch management, subscriptions, inventory, cost accounting, and printer or POS integrations. VietQR confirmation is manual. Payment webhooks, refunds, and disputes are out of scope.

## Evidence on Hand

The [guest menu](apps/web/src/app/guest/menu/guest-menu-view.tsx) reads `mockDishes`. It demonstrates dish selection but does not establish that an order reached the kitchen or that a payment appeared in revenue. The restaurant size and staffing figures describe the design scenario, not measured customer usage.

## Product Principles

1. **Keep the table in view.** Anyone adding items or settling a bill should be able to tell which table and session they are acting on.
2. **Make the next handoff clear.** When the kitchen finishes a dish, the server needs its name and destination. The diner needs to know it is awaiting delivery.
3. **Preserve what diners ordered.** Use the submitted price and options whenever someone reviews an item so diners, cooks, and servers work from the same record.
4. **Distinguish the amount due from the amount received.** When they differ, show both figures and the reason to the person reconciling the bill.
