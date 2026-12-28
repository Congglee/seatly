<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Seatly logo" width="88" height="88" />
</p>

# Seatly

**QR ordering, kitchen coordination, and table checkout for one family restaurant.**

Seatly is a web app for a single family restaurant in one location. Guests scan a table QR code to choose or create a payment group (shown as a tab in the app) within the table's open session, order across multiple rounds from their phones, the kitchen prepares dishes and marks them ready, servers deliver food and collect payment per group, and the owner reviews daily revenue, cashier shifts, and payment issues.

<p align="center">
  <img src=".zen/shared/assets/screenshots/01-login.png" alt="Seatly sign-in screen with the Seatly logo and the restaurant service-flow illustration" width="920" />
</p>

## Contents

- [What Seatly covers](#what-seatly-covers)
- [How a table session works](#how-a-table-session-works)
- [Features](#features)
- [Architecture](#architecture)
- [Local setup](#local-setup)
- [Sample data and accounts](#sample-data-and-accounts)
- [Payment modes](#payment-modes)
- [Screenshots](#screenshots)
- [Verification](#verification)

## What Seatly covers

Seatly runs one restaurant's full service cycle on sample data:

| Role         | What they do                                                                                                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest**    | Scans the table QR code, chooses or creates a payment group in the table session, browses the menu, orders over multiple rounds, follows dish progress, cancels dishes still waiting for the kitchen in their group, calls staff, and requests payment for the group. Guests do not need an account and only see their own group. |
| **Kitchen**  | Works the cooking queue grouped by table and payment group, accepts or rejects dishes, moves them through preparation, and marks them ready for pickup. Payment data is hidden.                                                                                                                                                   |
| **Employee** | Serves tables, marks dishes as delivered, handles guest requests, manages dishes and tables within permissions, creates and renames payment groups, moves dishes or whole order rounds between open groups, confirms payments per group, and runs cashier shifts.                                                                 |
| **Owner**    | Manages the menu, tables, receiving bank account, staff accounts, limits, and change history; reviews the dashboard, cashier shifts, payments, and payment issues; can also work kitchen and service tasks.                                                                                                                       |

Seatly starts with sample staff accounts. Public sign-up, platform administration, subscriptions, internal wallets, multiple branches, merging bills across tables, splitting a single dish across payers, moving one payment group to an empty table, group join codes, guest accounts, refunds, disputes, reservations, delivery, inventory, cost accounting, HR, POS or printer integrations, custom domains, and advanced analytics or AI are not part of Seatly. Multiple payment groups inside one table session are supported.

## How a table session works

- Each table has a fixed QR code and one open session at a time. A session can have one or more payment groups, and every order item belongs to exactly one group. Several guests can scan the same code; each device is tied to the group it chooses, and devices that choose the same group share its orders and bill.
- Scanning the QR code on an empty table opens the session and its first payment group (with an optional group name). If the session is already open, the guest sees the open groups and chooses one or creates a new group; the app never joins a guest to a group automatically, and there are no group join codes. Guests only see and operate their own group and can cancel their own dishes while they are still waiting for the kitchen.
- Each send creates an order round so the kitchen and staff can see what arrived together. Every dish keeps the name, price, options, and notes entered at order time. The kitchen accepts or rejects dishes, moves them through preparation, and marks them ready for pickup; staff screens show the table and payment group for each dish. A server marks each dish as delivered. Canceled and rejected dishes are not charged.
- Owner and Employee can create and rename payment groups and move individual dishes or whole order rounds between open groups at the same table. Moves update both groups' bills, invalidate their payment QR codes, and keep move history. Moving a table moves the whole session with all its groups.
- Checkout works per group: it lists the group's chargeable dishes and warns about dishes that have not been delivered yet. Staff record the amount received for that group and add a reason when it differs from the amount due. Only an Owner or Employee can confirm payment; a guest's transfer report only notifies staff.
- Confirming payment or closing a group without paying closes that group immediately and invalidates its QR codes. Each group has at most one confirmed payment. The session closes and frees the table only when the last group closes, and revenue counts each confirmed payment on its confirmation date in Vietnam time. Groups left without paying are recorded separately and do not count as revenue.
- Calling staff applies to the whole table session; requesting the bill applies to one payment group.

## Features

**Guest ordering**

- Open the table from the QR code: on an empty table create the first payment group with an optional group name; on an occupied table choose an open group or create a new one (no group join codes).
- Browse the menu by category, choose options and quantities, add notes, and order over multiple rounds for your group.
- Follow the group's dish progress live, cancel dishes still waiting for the kitchen in your group, call staff for the table, request the bill for your group, view the group's payment QR code, and report a bank transfer.

**Kitchen and service**

- Cooking queue grouped by table, payment group, and identical dishes, with due times, status filters, bulk actions, recently finished dishes, alerts when the restaurant is busy, and daily kitchen performance. Kitchen screens do not show payment data.
- Accept or reject dishes, move them through preparation, and mark them ready for pickup; rejected dishes include a reason.
- Staff order board grouped by table and payment group, with adding and renaming groups, selecting multiple dishes for bulk actions, guest service requests, delivery confirmation, moving dishes or whole order rounds between open groups, and per-group checkout. Tables can move an open session with all its payment groups to another empty table.

**Payments and reporting**

- Cash and VietQR checkout per payment group with warnings for undelivered dishes and required reasons for underpayment or overpayment; a guest transfer report never confirms payment or pauses ordering by itself.
- Optional automatic matching of SePay bank transfers against the active QR code, bill, and open state of a payment group, with duplicate protection, automatic payment confirmation once all dishes in that group are delivered, an ordering pause only for the affected group when money arrives early, and owner-only review of payment issues.
- Owner payment history that combines confirmed payments, bank transactions, and payment QR states, shows table and payment group labels, and supports date, type, and status filters plus search including group names.
- Cashier shifts with one shared open shift per restaurant, counted-cash close, reasons for differences, warnings for long or overnight shifts, and daily revenue breakdown for multi-day shifts; totals count confirmed payments per payment group.

**Management**

- Menu categories, dishes, options, availability, and dish photos.
- Tables, static QR codes with print preview, table status, open payment group count, and moving an open session with all its groups to another empty table.
- Staff accounts with roles, password resets, activation or deactivation, staff limits, and change history.
- Receiving bank account settings, owner dashboard (revenue, sessions, top dishes, payment overview), daily reports, and audit history. Payment counts are shown per paid group, and groups left without paying are counted per group.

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

The web app serves both guest and staff screens and passes regular requests to the API. The API applies the restaurant rules, stores data in PostgreSQL, and sends live updates when dishes, tables, payment groups, or payments change.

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

## Local setup

The steps below show how to run Seatly on your own computer with a Neon PostgreSQL database.

### Requirements

- Git
- Node.js 24.19 or newer
- pnpm 11.5 or newer
- A Neon account and project for PostgreSQL (the API uses `@prisma/adapter-neon`)

Check the installed versions:

```bash
node --version
pnpm --version
```

### 1. Get the source code

```bash
git clone https://github.com/Congglee/seatly.git
cd seatly
```

If you already have the repository, run the remaining steps from its root directory.

### 2. Install dependencies

```bash
pnpm install
```

### 3. Create the database

1. Sign in to [Neon](https://console.neon.tech/) and create a project, or open an existing project.
2. Open the project's **Connect** dialog or connection details.
3. Copy the **Pooled connection** string for `DATABASE_URL`.
4. Copy the **Direct connection** string for `DIRECT_URL`.

Seatly uses Neon's serverless driver through `@prisma/adapter-neon`. Keep the connection strings and their query parameters, including `sslmode=require`, intact. The database can start empty; the setup command creates the schema and sample data. Do not commit these values.

### 4. Configure the API environment

Copy `apps/api/.env.example` to `apps/api/.env`, then fill in the required values:

| Variable              | Value                                                                      |
| --------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`        | Pooled Neon connection string                                              |
| `DIRECT_URL`          | Direct Neon connection string; used by Prisma migrations and setup scripts |
| `ACCESS_TOKEN_SECRET` | Random secret of at least 32 characters                                    |
| `SEED_STAFF_PASSWORD` | Password for the sample staff accounts; at least 6 characters              |

Keep `NODE_ENV=development` and `PORT=8080` unless you need different values. Leave optional settings empty for a first local run: `UPLOADTHING_TOKEN` enables dish image uploads, `RESEND_API_KEY`/`MAIL_FROM` configure email, and `SEPAY_*` settings enable optional SePay transfer matching (disabled by default). See [apps/api/README.md](apps/api/README.md#environment-variables) for all variables.

### 5. Configure the web app environment

Copy `apps/web/.env.example` to `apps/web/.env.local` and keep these local values:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_APP_URL=http://localhost:3000
TRUSTED_PROXY_HOPS=1
```

`NEXT_PUBLIC_API_URL` is the address the Next.js server uses to reach the API. `NEXT_PUBLIC_APP_URL` is used to build table QR links and print previews. If you change either port, update both `.env` files and restart the app.

### 6. Prepare the database and sample data

```bash
pnpm local:setup
```

`pnpm local:setup` builds the shared package, generates the Prisma client, applies pending migrations using `DIRECT_URL`, and seeds the sample restaurants, staff accounts, menu, tables, and QR data.

### 7. Start the API and web app

```bash
pnpm local:start
```

Open `http://localhost:3000`. The API runs at `http://localhost:8080`, with interactive API documentation at `http://localhost:8080/docs`. Press `Ctrl+C` to stop both processes.

To run the services separately in two terminals, run these commands after the setup step succeeds:

```bash
pnpm --filter @seatly/api dev
```

```bash
pnpm --filter @seatly/web dev
```

### First sign-in

Sign in at `http://localhost:3000/login` as `owner.b@seatly.local` using the value of `SEED_STAFF_PASSWORD`. The sample data creates three restaurants; use **Restaurant B - Sample** for the main local working data.

After signing in, open **Tables** to copy a table's guest link or show its QR code in another browser window. Sign in as `kitchen.b@seatly.local` and `employee.b@seatly.local` in separate windows to follow the kitchen and service flows. See [Sample data and accounts](#sample-data-and-accounts) for the other accounts and the reset command.

### Setup troubleshooting

- `Invalid environment configuration`: check that all required variables in `apps/api/.env` are present and that `ACCESS_TOKEN_SECRET` has at least 32 characters and `SEED_STAFF_PASSWORD` at least 6.
- Database connection or migration errors: confirm `DATABASE_URL` is the pooled Neon string, `DIRECT_URL` is the direct Neon string, and the Neon project is active.
- Port already in use: change `PORT` in `apps/api/.env`, update `NEXT_PUBLIC_API_URL` in `apps/web/.env.local` (and `NEXT_PUBLIC_APP_URL` if you change the web port), then restart the app.
- To restore the sample data, run `pnpm --filter @seatly/api db:reset-sample`. It recreates only sample restaurants A, B, and C; use it only on a database whose sample data you are willing to reset.

## Sample data and accounts

The seed creates three restaurants:

| Restaurant            | Tables | Purpose                 |
| --------------------- | ------ | ----------------------- |
| Restaurant A - Quota  | 30     | Limit and quota checks  |
| Restaurant B - Sample | 10     | Main local working data |
| Restaurant C - Tenant | 30     | Data separation checks  |

Each sample restaurant has three staff accounts. Replace `b` with `a` or `c` for the other restaurants:

| Role     | Email                     |
| -------- | ------------------------- |
| Owner    | `owner.b@seatly.local`    |
| Employee | `employee.b@seatly.local` |
| Kitchen  | `kitchen.b@seatly.local`  |

The password for every sample staff account is the value of `SEED_STAFF_PASSWORD` in `apps/api/.env`. The seed also creates menu categories, dishes with photos and options, tables with QR codes, and sample sessions with a default payment group.

### Local behavior notes

- The Staff accounts screen creates and edits staff accounts, changes roles, resets passwords, and activates or deactivates accounts within the staff limit; changes are recorded in history.
- The profile form saves display name and avatar. To change a password, use Reset password in Staff accounts; the Settings page only shows guidance.
- Static table QR codes open the table's current session and let the guest choose or create a payment group; guests do not create accounts and there are no group join codes.
- Payment QR codes have no time-based expiry yet; a group's QR becomes invalid when replaced, when that group's bill changes (new order, canceled or rejected dish, or moved item), when the group or session closes, or when the receiving account changes.
- SePay transfers still waiting for delivery or owner review from the current shift are shown separately and count toward whichever shift is open when payment is confirmed. An early matched transfer locks ordering only for its group; an unresolved transfer blocks settling, closing without paying, or creating a new payment QR for that group until the owner resolves it. An open cashier shift that crosses midnight in Vietnam time or stays open for 16 hours shows an overdue warning but is never closed automatically. A closed shift spanning multiple days shows revenue for each day.

## Payment modes

### Manual cash and VietQR (default)

The checkout dialog totals a payment group's chargeable dishes, warns about dishes not yet delivered, and requires a reason for underpayment or overpayment. A guest's "I have transferred" report only informs staff; it never confirms payment or pauses ordering by itself. Only an Owner or Employee can confirm payment. Confirming payment or closing a group without paying closes that group immediately and invalidates its QR codes; each group has at most one confirmed payment, the table stays open until the last group closes, and groups left without paying are reported separately without revenue.

### SePay transfer matching (optional)

Seatly can automatically match incoming SePay bank transfers. It is off by default. When enabled, Seatly checks that the notification came from SePay and matches it to the receiving bank account, the active payment QR code of a payment group, the open group and table session, the group's bill, exact amount, and its delivery status. Once every chargeable dish in that group has been delivered, payment for the group is confirmed automatically and the group closes; the table is freed only if it was the last open group. If the transfer arrives earlier, it is kept for that group, new orders pause on every device in that group (other groups can keep ordering), staff are notified, and guests in the group can still follow dishes and call staff. When the group's last chargeable dish is delivered, Seatly checks again and confirms payment for the group once if everything still matches. A mismatch or second transfer goes to owner review. Only the owner can review and resolve payment issues, with a reason, on the payment reconciliation screen, which shows table and group labels and supports group-name search.

Setup, settings, and current verification status are documented in [apps/api/README.md](apps/api/README.md#payments-and-sepay-reconciliation).

## Screenshots

The screenshots below were captured from the local app using the seeded **Restaurant B - Sample** data. A guest visit at Table 3 is split into two payment groups: a cash group (Group 1) and a VietQR group (Group 2), with grouped Orders and Kitchen boards, per-group checkout, and the owner dashboard and reconciliation ledger after payment.

| Screen                     | Preview                                                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guest order status         | ![Guest order status screen with payment-group header, table support actions, mixed dish statuses, and the running total](.zen/shared/assets/screenshots/02-guest-orders.png)        |
| Kitchen queue              | ![Kitchen queue grouped by table and payment group with bulk actions, due times, and pending dishes](.zen/shared/assets/screenshots/03-kitchen.png)                                  |
| Orders and service         | ![Active orders grouped by table and payment group with dish status filters and per-dish statuses](.zen/shared/assets/screenshots/04-orders.png)                                     |
| Checkout dialog            | ![Checkout dialog for one payment group with bill lines, undelivered warning, payment methods, amount received, and confirm action](.zen/shared/assets/screenshots/05-checkout.png)  |
| Owner dashboard            | ![Owner dashboard after both payment groups are paid, showing revenue, payment-group counts, payment summary, and top dishes](.zen/shared/assets/screenshots/06-dashboard.png)       |
| Transaction reconciliation | ![Owner payment reconciliation ledger with summary cards, filters, and confirmed payments labelled by table and payment group](.zen/shared/assets/screenshots/07-reconciliation.png) |

## Verification

Run the main checks from the project root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
```

Automated checks run in GitHub Actions on pushes to `dev`, `staging`, and `main` and on pull requests. API end-to-end tests are not part of those checks because they need a prepared test database and `SEED_STAFF_PASSWORD`; they create their own test data and remove it afterward. The API tests cover keeping payment groups separate, moving dishes and order rounds between groups, paying groups separately, and SePay ordering pauses and automatic payment confirmation for a single group. Real bank-transfer checks were done earlier with the previous single-bill flow; no matched bank transfer has been verified in production yet. The multi-group update is currently on the `dev` branch and has not been deployed to staging or production, and live SePay test mode and production automatic confirmation are not verified against a real production transfer. See [Testing in apps/api/README.md](apps/api/README.md#testing) for the commands and [Payments and SePay reconciliation](apps/api/README.md#payments-and-sepay-reconciliation) for current verification status. Web-specific scripts and live-update tests are listed in [apps/web/README.md](apps/web/README.md#scripts).
