<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Seatly logo" width="88" height="88" />
</p>

# Seatly

**QR ordering, kitchen coordination, and table checkout for one family restaurant.**

Seatly is a web app for a single family restaurant in one location. Guests scan a table QR code to order over multiple rounds from their phones, the kitchen prepares dishes and marks them ready, servers deliver food and collect payment, and the owner reviews daily revenue, cashier shifts, and payment exceptions.

<p align="center">
  <img src=".zen/shared/assets/screenshots/01-login.png" alt="Seatly sign-in screen with the Seatly logo and the restaurant service-flow illustration" width="920" />
</p>

## Contents

- [What Seatly covers](#what-seatly-covers)
- [How a table session works](#how-a-table-session-works)
- [Features](#features)
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Demo data and walkthrough](#demo-data-and-walkthrough)
- [Payment modes](#payment-modes)
- [Screenshots](#screenshots)
- [Verification](#verification)

## What Seatly covers

Seatly runs one restaurant's full service cycle on sample data:

| Role        | What they do                                                                                                                                                                     |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest**   | Scans the table QR code, browses the menu, orders in multiple rounds, tracks item status, calls staff, and requests payment. Guests do not need an account.                     |
| **Kitchen** | Works the active kitchen queue, accepts or rejects items, moves dishes through preparation, and marks them `READY`.                                                              |
| **Employee** | Serves tables, confirms delivery (`SERVED`), responds to service requests, manages dishes and tables within permissions, confirms payments, and runs cashier shifts.          |
| **Owner**   | Manages the menu, tables, receiving account, staff accounts, limits, and audit history; reviews the dashboard, cashier shifts, and reconciliation; can also work kitchen and service tasks. |

The demo starts with preconfigured staff accounts. Public restaurant registration, platform administration, subscriptions, internal wallets, multiple branches, table merging, split bills, refunds, disputes, reservations, delivery, inventory, cost accounting, HR, POS or printer integrations, custom domains, and advanced analytics or AI are out of scope.

## How a table session works

- Each table has a static QR code and at most one open service session. Later scans join the same session, so several guests can order from separate phones and pay one bill.
- Each submission creates an `OrderBatch`, a display grouping with no status of its own. Each item keeps the name, price, options, and notes submitted at order time, and tracks its status history and due time.
- The kitchen marks a dish `READY`; a server marks it `SERVED` after delivery. Guests can cancel an item only while it is `PENDING`. Canceled and rejected items are excluded from the bill.
- Manual checkout totals billable items, warns about items not yet `SERVED`, and requires a reason for any shortfall or overpayment. Only an `Owner` or `Employee` can confirm payment.
- A confirmed payment closes the session, frees the table, and records the amount received on the confirmation date in `Asia/Ho_Chi_Minh`. A session has at most one confirmed payment. Unpaid departures are kept and reported as `ABANDONED_UNPAID` without counting toward revenue.

## Features

**Guest ordering**

- QR entry into a table session, optional table display name, and joining an existing open session.
- Category-based menu, dish options, prices, preparation times, availability states, notes, and multiple order rounds.
- Live item status, pending-item cancellation, call-staff and request-bill actions, payment QR, transfer report, and payment result.
- Real-time updates across multiple guest devices, the kitchen, and staff screens.

**Kitchen and service**

- Active kitchen queue grouped by table and identical dishes, due times, status filters, recently completed items, busy alerts, and today's performance.
- Accept, start preparing, mark `READY`, and reject unavailable items with a reason.
- Staff order board with item status filters, service request queue, delivery confirmation, checkout dialog, and table moves.

**Checkout, shifts, and reconciliation**

- Cash and manually verified VietQR checkout, unserved-item warnings, shortfall or overpayment reasons, and `ABANDONED_UNPAID` handling.
- VietQR EMV generation, QR version invalidation, and guest transfer reports that inform staff without settling the bill.
- Optional SePay webhook reconciliation with duplicate protection, delivery-based auto-settlement, ordering pause on early payment, and owner-only exception review.
- Owner reconciliation ledger combining confirmed payments, unsettled bank transactions, and QR states with date filters, search, and cursor pagination.
- Cashier shifts: one shared open shift per restaurant, counted-cash close, difference reasons, pending SePay transfer notices, overdue warnings, and multi-day revenue breakdowns.

**Management and reporting**

- Menu categories, dishes, flat options (options do not change price), availability states, and dish images through UploadThing.
- Tables, static QR codes and print preview, table status, and moving an open session to another table.
- Staff accounts: create, edit, assign roles, reset passwords, and inactivate or reactivate accounts within the restaurant's staff limit, with audit history.
- Restaurant limits, receiving bank account settings, owner dashboard (revenue, sessions, top dishes, reconciliation groups), daily reports, and audit history.

## Architecture

Seatly is a pnpm workspace with a Next.js web app, a NestJS API, and a shared TypeScript package for Zod contracts and realtime event definitions.

```mermaid
flowchart LR
  Guest["Guest phones"] --> Web
  Staff["Staff browsers"] --> Web
  Web["apps/web<br/>Next.js App Router + BFF"] --> API["apps/api<br/>NestJS REST + Socket.IO"]
  API --> DB[("PostgreSQL<br/>Prisma + Neon adapter")]
  Web --- Shared["packages/shared<br/>Zod contracts + realtime events"]
  API --- Shared
  SePay["SePay<br/>optional"] -->|Verified webhook| API
  API -->|Image upload| UploadThing["UploadThing"]
  API -.->|Realtime events| Guest
  API -.->|Realtime events| Staff
```

The browser talks only to the Next.js app, including its same-origin BFF route handlers under `/api/*`. Those handlers read staff or guest credentials from HTTP-only cookies and forward requests to the NestJS API. Socket.IO clients connect to the API with a short-lived realtime token.

| Area       | Stack                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| Web        | Next.js 15 (App Router), React 19, TanStack Query, Tailwind CSS 4, customized shadcn/ui, Socket.IO client  |
| API        | NestJS 11, Prisma 7 with the Neon adapter, PostgreSQL, nestjs-zod, Socket.IO, Pino, Swagger                 |
| Shared     | `@seatly/shared`: Zod contracts, response types, and realtime event names                                  |
| Tooling    | TypeScript 5.9, Turborepo, pnpm 11.5, Node.js >= 24.19                                                     |
| CI         | GitHub Actions: Prisma generate, lint, typecheck, tests, build                                             |

Repository layout:

```text
seatly/
├─ apps/
│  ├─ web/              Next.js app, BFF route handlers, UI, and design system
│  └─ api/              NestJS API, Prisma schema, migrations, seed, and E2E tests
├─ packages/
│  └─ shared/           Shared Zod contracts and realtime event definitions
├─ scripts/
│  └─ local-demo.mjs    Local setup and start helpers
└─ .github/workflows/   CI workflow
```

## Quick start

Requirements: Node.js >= 24.19 and pnpm >= 11.5.

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create `apps/api/.env` from `apps/api/.env.example` and fill the required values: `DATABASE_URL`, `DIRECT_URL`, `ACCESS_TOKEN_SECRET`, and `SEED_STAFF_PASSWORD`. Optional email, upload, and SePay variables are only needed for those features. See [apps/api/README.md](apps/api/README.md#environment-variables) for the full reference.

3. Create `apps/web/.env.local` from `apps/web/.env.example`:

   ```dotenv
   NEXT_PUBLIC_API_URL=http://localhost:8080
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

4. Prepare the local database and shared package:

   ```bash
   pnpm local:setup
   ```

   This builds `@seatly/shared`, generates the Prisma client, applies migrations, and seeds the three sample restaurants.

5. Start the API and web app together:

   ```bash
   pnpm local:start
   ```

   Open `http://localhost:3000`. The API runs at `http://localhost:8080`, with Swagger at `/docs` and a health check at `/health`.

You can also run the steps manually with `pnpm --filter @seatly/shared build`, `pnpm --filter @seatly/api db:generate`, `pnpm --filter @seatly/api db:migrate:deploy`, `pnpm --filter @seatly/api db:seed`, and `pnpm dev`. Use `pnpm --filter @seatly/api db:reset-demo` only on a database whose sample data may be reset; it resets and reseeds only sample tenants A, B, and C.

## Demo data and walkthrough

The seed creates three sample restaurants:

| Restaurant        | Tables | Purpose                                           |
| ----------------- | ------ | ------------------------------------------------- |
| Quán A - Quota    | 30     | Limit and quota checks                            |
| Quán B - Demo     | 10     | Main single-restaurant demo                       |
| Quán C - Tenant   | 30     | Restaurant-scoped data isolation checks           |

For the demo, use **Quán B - Demo** and sign in with:

| Role     | Email                  |
| -------- | ---------------------- |
| Owner    | `owner.b@seatly.local` |
| Employee | `employee.b@seatly.local` |
| Kitchen  | `kitchen.b@seatly.local` |

The password for every seeded staff account is the value of `SEED_STAFF_PASSWORD`.

Recommended flow on a fresh table:

1. Open the Tables page and use the table's static QR code or guest link. Open the same table in two guest browser sessions, optionally set a table display name, and submit separate order rounds.
2. As Kitchen, accept items, reject one unavailable item with a reason, prepare the rest, and mark them `READY`. The kitchen screen groups identical dishes and shows queue alerts and today's performance.
3. As Employee, serve the dishes, confirm delivery, respond to a `CALL_STAFF` request, open checkout, and confirm cash or manually verified VietQR. Check that the table is free and the owner's report increases by the amount received.
4. As Employee or Owner, open a cashier shift at `/manage/cashier-shifts`, review shift totals, close the shift with counted cash, and check that the reconciliation ledger still matches confirmed payments.
5. As Owner, review the dashboard and the transaction reconciliation page at `/manage/payment-reviews`.

Demo notes:

- The staff account screen uses the accounts API to create, edit, change roles, reset passwords, and inactivate or reactivate accounts within the restaurant's staff limit, with audit history.
- The profile form saves display name and avatar through `PATCH /auth/me`. Changing a password from the settings page shows guidance only; use the password reset action in staff account management instead.
- Static table QR codes link guests to the current table session; guests do not create accounts.
- Payment QR codes do not expire on a timer yet; "Hết hiệu lực" reflects `invalidatedAt`.
- Pending SePay transfers from the current shift are shown separately and count toward the shift that is open when payment is confirmed. An open shift crossing midnight in Vietnam time or staying open for 16 hours shows an overdue warning but is never closed automatically; history for a closed multi-day shift includes a per-day revenue breakdown.

## Payment modes

### Manual cash and VietQR (default)

The checkout dialog totals billable items, warns about items not yet `SERVED`, and requires a reason for underpayment or overpayment. A guest's "I have transferred" report only informs staff; it does not settle the session. Only `Owner` and `Employee` can confirm payment.

### SePay webhook reconciliation (optional)

SePay reconciliation is implemented and disabled by default (`SEPAY_ENABLED=false`). When enabled, the API verifies the webhook source and matches the incoming transfer to the receiving account, active QR version, current bill, exact amount, and open session. It auto-settles once every billable item is `SERVED`. If funds match before delivery is complete, the session stays open, new orders are paused across devices, and staff are notified; guests can still track dishes and call staff. Only the owner can review and resolve payment exceptions, with a reason, at `/manage/payment-reviews`.

Configuration, webhook endpoints, environment variables, matching rules, and verification status are documented in [apps/api/README.md](apps/api/README.md#payments-and-sepay-reconciliation).

## Screenshots

The screenshots below were captured from the local app using the seeded **Quán B - Demo** data, two guest order rounds at Bàn 3, and a cash checkout:

| Screen                     | Preview                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Guest order status         | ![Guest order status screen with item statuses, table support actions, and the running total](.zen/shared/assets/screenshots/02-guest-orders.png) |
| Kitchen queue              | ![Kitchen queue with active item states and due-time warnings](.zen/shared/assets/screenshots/03-kitchen.png)                             |
| Orders and service         | ![Active orders grouped by table with item status filters](.zen/shared/assets/screenshots/04-orders.png)                                  |
| Checkout dialog            | ![Checkout dialog with bill lines, unserved warning, payment methods, and received amount](.zen/shared/assets/screenshots/05-checkout.png) |
| Owner dashboard            | ![Owner dashboard showing revenue, sessions, reconciliation groups, and top dishes](.zen/shared/assets/screenshots/06-dashboard.png)       |
| Transaction reconciliation | ![Owner reconciliation ledger with summary cards, filters, and confirmed payments](.zen/shared/assets/screenshots/07-reconciliation.png)   |

## Verification

Run the repository checks from the root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
```

The CI workflow runs on pushes to `dev`, `staging`, and `main` and on pull requests. It installs dependencies with a frozen lockfile, generates the Prisma client, and runs `lint`, `typecheck`, `test`, and `build` on Node.js 24.19 with pnpm 11.5.

API E2E tests are not part of CI. They require a migrated database and `SEED_STAFF_PASSWORD`, create isolated fixtures, and remove them afterward; see [Testing in apps/api/README.md](apps/api/README.md#testing) for the commands. Frontend-specific scripts and realtime connection tests are listed in [apps/web/README.md](apps/web/README.md#scripts).
