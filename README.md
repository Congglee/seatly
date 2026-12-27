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
- [Quick start](#quick-start)
- [Demo data and walkthrough](#demo-data-and-walkthrough)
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

The demo starts with sample staff accounts. Public sign-up, platform administration, subscriptions, internal wallets, multiple branches, merging bills across tables, splitting a single dish across payers, moving one payment group to an empty table, group join codes, guest accounts, refunds, disputes, reservations, delivery, inventory, cost accounting, HR, POS or printer integrations, custom domains, and advanced analytics or AI are not part of the demo. Multiple payment groups inside one table session are supported.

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

| Restaurant            | Tables | Used for               |
| --------------------- | ------ | ---------------------- |
| Restaurant A - Quota  | 30     | Limit checks           |
| Restaurant B - Demo   | 10     | Main demo              |
| Restaurant C - Tenant | 30     | Data separation checks |

For the demo, use **Restaurant B - Demo** and sign in with:

| Role     | Email                     |
| -------- | ------------------------- |
| Owner    | `owner.b@seatly.local`    |
| Employee | `employee.b@seatly.local` |
| Kitchen  | `kitchen.b@seatly.local`  |

The password for every sample staff account is the value of `SEED_STAFF_PASSWORD`.

Recommended flow for a two-group demo on a fresh table (for example Table 3 with Group 1 paid by cash and Group 2 paid by VietQR):

1. Open the Tables screen and show a table's QR code or guest link. Open the link in two browser windows: the first guest opens the empty table, optionally names the group, and sends an order round; the second guest sees the open group, either joins it or creates a second payment group, and sends another round. Each payment group has its own bill, payment QR code, and ordering pause.
2. As Kitchen, accept dishes, reject one unavailable dish with a reason, prepare the rest, and mark them ready for pickup. Show the queue grouped by table and payment group with bulk actions, alerts, and today's performance.
3. As Employee, deliver dishes and mark them delivered, respond to a call-staff request, then open checkout for one group (for example Group 1 by cash). Confirm that its group closes while the table stays open for the other group. Check out the second group (for example Group 2 by a checked VietQR transfer) and confirm that the last group closes the session, frees the table, and that the owner's revenue increases by the amounts received.
4. As Employee or Owner, open a cashier shift on the Cashier shifts screen, review the totals from confirmed group payments, close the shift with counted cash, and confirm that the payment history still matches.
5. As Owner, review the dashboard (payment counts per paid group and groups left without paying counted per group) and the payment reconciliation ledger with table and group labels.

Demo notes:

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

The screenshots below were captured from the local app using the seeded **Restaurant B - Demo** data. A guest visit at Table 3 is split into two payment groups: a cash group (Group 1) and a VietQR group (Group 2), with grouped Orders and Kitchen boards, per-group checkout, and the owner dashboard and reconciliation ledger after payment.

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
