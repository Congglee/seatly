<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Seatly logo" width="88" height="88" />
</p>

# Seatly

**QR ordering, kitchen coordination, and table checkout for one family restaurant.**

Seatly is a web app for a single family restaurant in one location. Guests scan a table QR code to order across multiple rounds from their phones, the kitchen prepares dishes and marks them ready, servers deliver food and collect payment, and the owner reviews daily revenue, cashier shifts, and payment issues.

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

| Role         | What they do                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest**    | Scans the table QR code, browses the menu, orders over multiple rounds, follows dish progress, calls staff, and requests payment. Guests do not need an account.                            |
| **Kitchen**  | Works the cooking queue, accepts or rejects dishes, moves them through preparation, and marks them ready for pickup.                                                                        |
| **Employee** | Serves tables, marks dishes as delivered, handles guest requests, manages dishes and tables within permissions, confirms payments, and runs cashier shifts.                                 |
| **Owner**    | Manages the menu, tables, receiving bank account, staff accounts, limits, and change history; reviews the dashboard, cashier shifts, and payments; can also work kitchen and service tasks. |

The demo starts with sample staff accounts. Public sign-up, platform administration, subscriptions, internal wallets, multiple branches, merging tables, splitting bills, refunds, disputes, reservations, delivery, inventory, cost accounting, HR, POS or printer integrations, custom domains, and advanced analytics or AI are not part of the demo.

## How a table session works

- Each table has a fixed QR code and one open visit at a time. Several guests can scan the same code, order from separate phones over multiple rounds, and share one bill.
- Each send creates an order round so the kitchen and staff can see what arrived together. Every dish keeps the name, price, options, and notes entered at order time.
- The kitchen accepts or rejects dishes, moves them through preparation, and marks them ready for pickup. A server marks each dish as delivered. Guests can cancel a dish only while it is still waiting for the kitchen; canceled and rejected dishes are not charged.
- Checkout lists the dishes being charged and warns about dishes that have not been delivered yet. Staff record the amount received and add a reason when it differs from the amount due. Only an Owner or Employee can confirm payment.
- A confirmed payment closes the table visit, frees the table, and counts the amount received on that date in Vietnam time. A visit has at most one confirmed payment. Guests who leave without paying are recorded separately and do not count as revenue.

## Features

**Guest ordering**

- Join a table visit from the table QR code, optionally with a display name.
- Browse the menu by category, choose options and quantities, add notes, and order over multiple rounds.
- Follow each dish's progress live, cancel dishes still waiting for the kitchen, call staff, request the bill, view the payment QR code, and report a bank transfer.

**Kitchen and service**

- Cooking queue grouped by table and identical dishes, with due times, status filters, recently finished dishes, alerts when the restaurant is busy, and daily kitchen performance.
- Accept or reject dishes, move them through preparation, and mark them ready for pickup; rejected dishes include a reason.
- Staff order board grouped by table, guest service requests, delivery confirmation, checkout, and moving a visit to another table.

**Payments and reporting**

- Cash and VietQR checkout with warnings for undelivered dishes and required reasons for underpayment or overpayment.
- Optional automatic matching of SePay bank transfers, with duplicate protection, automatic settlement once all dishes are delivered, an ordering pause when money arrives early, and owner-only review of exceptions.
- Owner payment history that combines confirmed payments, bank transactions, and payment QR states, with date filters and search.
- Cashier shifts with one shared open shift per restaurant, counted-cash close, reasons for differences, warnings for long or overnight shifts, and daily revenue breakdown for multi-day shifts.

**Management**

- Menu categories, dishes, options, availability, and dish photos.
- Tables, static QR codes with print preview, table status, and moving an open visit to another table.
- Staff accounts with roles, password resets, activation or deactivation, staff limits, and change history.
- Receiving bank account settings, owner dashboard (revenue, visits, top dishes, payment overview), daily reports, and audit history.

## Architecture

Seatly is one repository with three main parts: a web app for guests and staff, an API for business logic and data, and a shared package for common code.

```mermaid
flowchart LR
  Guest["Guest phones"] --> Web
  Staff["Staff screens"] --> Web
  Web["Web app<br/>Next.js"] --> API["API<br/>NestJS"]
  API --> DB[("Database<br/>PostgreSQL")]
  API -.->|Live updates| Guest
  API -.->|Live updates| Staff
  API --> Photos["Photo storage<br/>UploadThing"]
  SePay["SePay<br/>optional"] -->|Payment notifications| API
  Web --- Shared["Shared package<br/>common code"]
  API --- Shared
```

The web app serves both guest and staff screens and passes regular requests to the API. The API applies the restaurant rules, stores data in PostgreSQL, and sends live updates when dishes, tables, or payments change.

| Part              | Built with                                                |
| ----------------- | --------------------------------------------------------- |
| Web app           | Next.js 15, React 19, Tailwind CSS, customized shadcn/ui  |
| API               | NestJS 11, Prisma, PostgreSQL, Socket.IO for live updates |
| Shared package    | TypeScript code shared by the web app and the API         |
| Development setup | TypeScript, pnpm, Turborepo, Node.js 24.19 or newer       |

Repository layout:

```text
seatly/
├─ apps/
│  ├─ web/        Web app for guests and staff
│  └─ api/        API, database schema, sample data, and tests
├─ packages/
│  └─ shared/     Shared code used by both apps
├─ scripts/       Local setup helpers
└─ .github/       Automated checks
```

## Quick start

Requirements: Node.js 24.19 or newer and pnpm 11.5 or newer.

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `apps/api/.env.example` to `apps/api/.env` and fill the required values: `DATABASE_URL`, `DIRECT_URL`, `ACCESS_TOKEN_SECRET`, and `SEED_STAFF_PASSWORD`. Email, image upload, and SePay settings are optional. See [apps/api/README.md](apps/api/README.md#environment-variables) for details.

3. Copy `apps/web/.env.example` to `apps/web/.env.local`:

   ```dotenv
   NEXT_PUBLIC_API_URL=http://localhost:8080
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

4. Prepare the shared code, database, and sample data:

   ```bash
   pnpm local:setup
   ```

5. Start the web app and API together:

   ```bash
   pnpm local:start
   ```

   Open `http://localhost:3000`. The API runs at `http://localhost:8080`, with interactive API documentation at `/docs`.

Each step can also be run separately; the web and API READMEs list the individual commands. To reset sample data, use `pnpm --filter @seatly/api db:reset-demo`. It recreates only sample restaurants A, B, and C.

## Demo data and walkthrough

The sample data creates three restaurants:

| Restaurant      | Tables | Used for               |
| --------------- | ------ | ---------------------- |
| Quán A - Quota  | 30     | Limit checks           |
| Quán B - Demo   | 10     | Main demo              |
| Quán C - Tenant | 30     | Data separation checks |

For the demo, use **Quán B - Demo** and sign in with:

| Role     | Email                     |
| -------- | ------------------------- |
| Owner    | `owner.b@seatly.local`    |
| Employee | `employee.b@seatly.local` |
| Kitchen  | `kitchen.b@seatly.local`  |

The password for every sample staff account is the value of `SEED_STAFF_PASSWORD`.

Recommended flow on a fresh table:

1. Open the Tables screen and show a table's QR code or guest link. Open the same table in two browser windows, optionally enter a table name, and send separate order rounds.
2. As Kitchen, accept dishes, reject one unavailable dish with a reason, prepare the rest, and mark them ready for pickup. Show the grouped queue, alerts, and today's performance.
3. As Employee, deliver dishes and mark them delivered, respond to a call-staff request, open checkout, and confirm cash or a checked VietQR transfer. Confirm that the table is free and that the owner's revenue increases by the amount received.
4. As Employee or Owner, open a cashier shift on the Cashier shifts screen, review the totals, close the shift with counted cash, and confirm that the payment history still matches.
5. As Owner, review the dashboard and the payment reconciliation screen.

Demo notes:

- The Staff accounts screen creates and edits staff accounts, changes roles, resets passwords, and activates or deactivates accounts within the staff limit; changes are recorded in history.
- The profile form saves display name and avatar. To change a password, use Reset password in Staff accounts; the Settings page only shows guidance.
- Static table QR codes open or join the table's current visit; guests do not create accounts.
- Payment QR codes have no time-based expiry yet; they become invalid when replaced or when the visit closes.
- Pending SePay transfers from the current shift are shown separately and count toward whichever shift is open when payment is confirmed. An open cashier shift that crosses midnight in Vietnam time or stays open for 16 hours shows an overdue warning but is never closed automatically. A closed shift spanning multiple days shows revenue for each day.

## Payment modes

### Manual cash and VietQR (default)

The checkout dialog totals the dishes being charged, warns about dishes not yet delivered, and requires a reason for underpayment or overpayment. A guest's "I have transferred" report only informs staff; it does not settle the visit. Only an Owner or Employee can confirm payment.

### SePay transfer matching (optional)

Seatly can automatically match incoming SePay bank transfers. It is off by default. When enabled, Seatly checks that the notification came from SePay and matches it to the receiving bank account, current payment QR code, open table visit, bill, exact amount, and delivery status. Once every chargeable dish has been delivered, the visit settles automatically and the table is freed. If the transfer arrives earlier, the visit stays open, new orders pause on all devices, staff are notified, and guests can still follow dishes and call staff. Only the owner can review and resolve payment exceptions, with a reason, on the payment reconciliation screen.

Setup, settings, and current verification status are documented in [apps/api/README.md](apps/api/README.md#payments-and-sepay-reconciliation).

## Screenshots

The screenshots below were captured from the local app using the seeded **Quán B - Demo** data, two guest order rounds at Bàn 3, and a cash checkout:

| Screen                     | Preview                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guest order status         | ![Guest order status screen with dishes, table support actions, and the running total](.zen/shared/assets/screenshots/02-guest-orders.png)       |
| Kitchen queue              | ![Kitchen queue with dishes in different stages and due-time warnings](.zen/shared/assets/screenshots/03-kitchen.png)                            |
| Orders and service         | ![Active orders grouped by table with dish status filters](.zen/shared/assets/screenshots/04-orders.png)                                         |
| Checkout dialog            | ![Checkout dialog with bill lines, undelivered warning, payment methods, and amount received](.zen/shared/assets/screenshots/05-checkout.png)    |
| Owner dashboard            | ![Owner dashboard showing revenue, visits, payment summary, and top dishes](.zen/shared/assets/screenshots/06-dashboard.png)                     |
| Transaction reconciliation | ![Owner payment reconciliation ledger with summary cards, filters, and confirmed payments](.zen/shared/assets/screenshots/07-reconciliation.png) |

## Verification

Run the main checks from the project root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
```

Automated checks run in GitHub Actions on pushes to `dev`, `staging`, and `main` and on pull requests. API end-to-end tests are not part of those checks because they need a prepared test database and `SEED_STAFF_PASSWORD`; they create their own test data and remove it afterward. See [Testing in apps/api/README.md](apps/api/README.md#testing) for the commands. Web-specific scripts and live-update tests are listed in [apps/web/README.md](apps/web/README.md#scripts).
