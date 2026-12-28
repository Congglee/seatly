# Seatly API

`@seatly/api` is the backend for Seatly, built with NestJS, Prisma, and PostgreSQL. It stores the restaurant data and live updates used by the web app, manages staff accounts and access, and enforces the rules for tables, ordering, kitchen work, payments, and reports.

For the product overview, local setup, sample data, and screenshots, see the root [README](../../README.md). For frontend details, see [apps/web/README.md](../web/README.md).

## What the API handles

- **Staff accounts and access:** email and password sign-in, roles (Owner, Employee, Kitchen), account creation and updates, password resets, restaurant limits, and keeping each restaurant's data separate.
- **Menu and tables:** categories, dishes, options, availability, dish photos, tables, and QR codes.
- **Table sessions and ordering:** guest entry from a table QR code, payment groups within a table session, order rounds, dish progress and history, kitchen queue and performance, service requests, moving a whole session to another table, and moving dishes or whole order rounds between open payment groups.
- **Checkout and payments:** each payment group has its own bill, cash and VietQR confirmation, guest transfer reports, payment QR codes, cashier shifts, payment reconciliation, and owner reports.
- **Optional SePay matching:** checks incoming bank transfers against the matching payment group and bill, confirms payment automatically for delivered orders, pauses new orders only for that group when money arrives early, and saves exceptions for owner review.
- **Supporting features:** live updates, image uploads, optional email settings, request logging, interactive API documentation, and a health check.

Staff sign-in is the only sign-in flow; public registration, email verification, and email password reset are not implemented. Staff accounts come from the sample data or are created by an owner.

## How the code is organized

Each feature lives in its own folder under `src/routes`, with separate parts for HTTP endpoints, business logic, and database access. Shared code under `src/shared` handles configuration, access checks, request validation, logging, email, and payment helpers.

```mermaid
flowchart LR
  Client["Web app"] --> Route["API endpoint"]
  Route --> Logic["Feature logic"]
  Logic --> DB[("PostgreSQL")]
  Logic -.->|Live updates| Client
  SePay["SePay notification<br/>optional"] --> Route
```

### Access and security

Staff sign in with email and password. Each account belongs to one restaurant and has one role; staff requests are limited to that restaurant's data. Guests do not sign in. Scanning a table QR code and choosing or creating a payment group gives a guest access to that table session and group only. Guest actions work only while the group and session are open, except for the screen that shows how a closed group ended.

Requests are checked before they reach business logic, and protected routes verify the caller's role or guest access. Requests are also rate-limited. Backend logs are written to `logs/app.log`. Never commit `.env` or secrets.

### Live updates

Open screens receive live changes for orders, kitchen work, service requests, tables, payment groups, payment state, and payment issues through a live connection. Staff receive updates for their restaurant and role. Guests receive updates only for their payment group and table session, such as changes to the group, table moves, and the session closing.

## Database

The API uses PostgreSQL through Prisma. The schema is in `prisma/schema.prisma`, database change scripts live alongside it, and sample data is created by `prisma/seed.ts`. The generated Prisma client in `src/generated/prisma` should not be edited by hand.

| Area                      | What it stores                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Restaurants and staff     | Restaurants, staff accounts, roles, settings, limits, and receiving accounts                                      |
| Menu and tables           | Menu categories, dishes, options, tables, and QR codes                                                            |
| Table sessions and orders | Table sessions, payment groups, order rounds, dishes, options, status history, table moves, and item move history |
| Service requests          | Calls for staff (whole table) and bill requests (one payment group)                                               |
| Payments and shifts       | Confirmed payments (one per group), payment QR codes, SePay transfers, and cashier shifts                         |
| Audit log                 | History of important changes                                                                                      |

### Database commands

Run from the repository root:

| Command                                       | Purpose                                                              |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm --filter @seatly/api db:validate`       | Check the schema file.                                               |
| `pnpm --filter @seatly/api db:format`         | Format the schema file.                                              |
| `pnpm --filter @seatly/api db:generate`       | Regenerate the database client.                                      |
| `pnpm --filter @seatly/api db:migrate`        | Create and apply a database change in development.                   |
| `pnpm --filter @seatly/api db:migrate:deploy` | Apply pending database changes.                                      |
| `pnpm --filter @seatly/api db:seed`           | Load sample restaurants, staff, menu, and tables.                    |
| `pnpm --filter @seatly/api db:reset-sample`   | Reset and reload only sample restaurants A, B, and C; use with care. |

### Sample data

The seed creates three restaurants:

| Restaurant            | Tables | Used for               |
| --------------------- | ------ | ---------------------- |
| Restaurant A - Quota  | 30     | Limit checks           |
| Restaurant B - Sample | 10     | Main sample            |
| Restaurant C - Tenant | 30     | Data separation checks |

Each restaurant has three staff accounts: `owner.b@seatly.local`, `employee.b@seatly.local`, and `kitchen.b@seatly.local`. Replace `b` with `a` or `c` for the other sample restaurants. The password is the value of `SEED_STAFF_PASSWORD`. The seed also creates menu categories, dishes with photos and options, and table QR codes. Seeded table sessions include one default payment group.

`pnpm local:setup` at the repository root builds the shared package, regenerates the database client, applies database changes, and loads the sample data.

## Environment variables

Copy `apps/api/.env.example` to `apps/api/.env` and fill the values. The app checks required settings at startup. Never commit `.env` or secrets.

| Variable               | Required                 | Notes                                                                                                |
| ---------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------- |
| `NODE_ENV`             | No                       | `development`, `test`, `production`, or `staging`; default `development`.                            |
| `PORT`                 | No                       | Server port; default `8080`.                                                                         |
| `DATABASE_URL`         | Yes                      | PostgreSQL connection string used by the app.                                                        |
| `DIRECT_URL`           | Yes for database changes | Direct PostgreSQL connection for database changes and scripts; the local setup script requires it.   |
| `ACCESS_TOKEN_SECRET`  | Yes                      | Secret used for staff sign-in security; at least 32 characters.                                      |
| `SEED_STAFF_PASSWORD`  | For seeding              | Password for sample staff accounts; at least 6 characters. Only used by the seed script.             |
| `UPLOADTHING_TOKEN`    | Optional                 | Needed for image uploads.                                                                            |
| `RESEND_API_KEY`       | Optional                 | Email service key; current sign-in flow does not send email.                                         |
| `MAIL_FROM`            | Optional                 | Sender address for email, for example `Seatly <onboarding@resend.dev>`.                              |
| `SEPAY_ENABLED`        | Optional                 | Off unless set to `true` or `1`.                                                                     |
| `SEPAY_RESTAURANT_ID`  | When SePay is enabled    | Restaurant ID (UUID) that receives the SePay notifications.                                          |
| `SEPAY_BANK_BIN`       | When SePay is enabled    | 6-digit bank code matching the receiving account in Seatly settings.                                 |
| `SEPAY_GATEWAY`        | When SePay is enabled    | Exact bank gateway name SePay sends, for example `Vietcombank`; `SEPAY_EXPECTED_GATEWAY` also works. |
| `SEPAY_WEBHOOK_SECRET` | One auth method required | Shared secret for SePay signatures; at least 16 characters.                                          |
| `SEPAY_API_KEY`        | One auth method required | API key alternative to the shared secret; `PAYMENT_API_KEY` also works.                              |

If both `SEPAY_WEBHOOK_SECRET` and `SEPAY_API_KEY` are set, either method is accepted. The shared email service is set up through Resend, but the current sign-in flow does not send email.

## API overview

Local API address: `http://localhost:8080`. Interactive API documentation is at `http://localhost:8080/docs`, with full request and response details.

| Area                          | Route prefix                                      | Who can use it                                                                                                             |
| ----------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Health check                  | `/health`                                         | Anyone                                                                                                                     |
| Sign-in and profile           | `/auth`                                           | Public sign-in and refresh; staff for the rest                                                                             |
| Staff accounts, limits, audit | `/accounts`, `/settings`, `/audit-logs`           | Owner                                                                                                                      |
| Menu and tables               | `/menu`, `/tables`                                | Staff by role                                                                                                              |
| Guest table entry             | `/guest/tables`                                   | Guests with a table QR code; view the table, choose or create a payment group                                              |
| Guest payment group           | `/guest/tabs`                                     | Guests for their own payment group only: menu, orders, service requests, bill QR code, transfer report, and payment result |
| Orders, kitchen, service      | `/orders`, `/kitchen`, `/service-requests`        | Staff by role                                                                                                              |
| Sessions, payment groups      | `/sessions`, `/tabs`, `/cashier-shifts`           | Owner and Employee                                                                                                         |
| Payments and reports          | `/payment-reviews`, `/reconciliation`, `/reports` | Owner                                                                                                                      |
| Image uploads                 | `/uploads/images`                                 | Owner and Employee; JPEG, PNG, or WebP up to 4 MB                                                                          |
| Live updates                  | `/realtime/token`                                 | Staff; guests use the route under their payment group                                                                      |
| SePay notifications           | `/webhooks/sepay` (plus legacy paths)             | SePay, checked by signature or API key                                                                                     |

Staff routes require a staff sign-in and are limited to that restaurant. Guest table routes use the table QR code; after choosing or creating a payment group, the guest can use only that group's routes while the group and table session are open. The route that shows how a closed group ended remains available after closing. Multiple devices can choose the same group and share it; there are no group join codes. SePay notification paths are verified by the shared secret or API key; exact headers and payloads are documented in the API code and tests.

## Payments and SePay reconciliation

### Manual cash and VietQR

- Each payment group has its own bill. A bill includes only chargeable dishes; canceled and rejected dishes are left out. Checkout warns when some dishes for the group have not been delivered yet.
- Only an Owner or Employee can confirm payment. A guest's report that they transferred money only notifies staff and never confirms payment or pauses ordering by itself.
- The amount received is stored separately from the amount due. Any shortfall or overpayment requires a reason. Reports and cashier shifts count confirmed payments per payment group.
- Each payment group can have at most one confirmed payment. Confirming payment or closing a group without paying closes that group immediately, invalidates its payment QR codes, and cancels its open bill request. The table session stays open while another group is open; closing the last group closes the session, frees the table, and records the session as paid if any group was paid, otherwise as left without paying. The closing time, source, and staff member come from the last group closed.
- Closing a group without paying keeps its bill for reports, but the amount does not count as revenue; unpaid groups are reported per group.
- A group with an unresolved SePay transfer cannot be paid, closed without paying, or given a new payment QR code until the owner resolves it. Other groups at the same table are unaffected.
- Payment QR codes do not expire by time yet. A QR code becomes invalid when it is replaced, when the group's bill changes (a new order, a canceled or rejected dish, or dishes moved in or out), when the group or session closes, or when the receiving bank account changes.

### Cashier shifts

- Each restaurant has at most one open cashier shift. Owner or Employee can open one; the person who opened it or any Owner can close it.
- Shift totals count confirmed payments for payment groups by confirmation time: cash revenue, cash expected in the drawer, transfer revenue, total revenue, counted cash, and the difference with a required reason when the count does not match.
- SePay transfers still waiting for delivery or owner review during the current shift are shown separately and are not included in a closed shift. The shift screen explains that they count toward whichever shift is open when payment is confirmed.
- An open shift that crosses a Vietnam calendar day or stays open for 16 hours shows an overdue warning in the shift card and close dialog. It is never closed automatically and blocks opening another shift until it is closed.
- Closed shifts spanning two or more Vietnam calendar days show revenue for each day.

### SePay setup

SePay matching is off by default. To connect a bank account:

1. In Seatly as Owner, open **Settings → Receiving money** and save the receiving bank account: 6-digit bank code, account number, account holder name, and enable it. This account must match the SePay bank code and gateway settings.
2. Add the SePay values to `apps/api/.env` (never commit them): `SEPAY_ENABLED=true`, `SEPAY_RESTAURANT_ID`, `SEPAY_BANK_BIN`, `SEPAY_GATEWAY`, and either `SEPAY_WEBHOOK_SECRET` or `SEPAY_API_KEY`. For the sample restaurant, use Restaurant B's restaurant ID from the database or sample data.
3. In SePay's dashboard, create a **money in** notification (webhook) pointing to your public HTTPS API at `https://<public-api-host>/webhooks/sepay` (`/sepay/webhook` and `/payments/sepay/webhook` also work):
   - Use the same shared secret to sign notifications, or use API key authentication.
   - Use JSON payloads.
   - Set payment code recognition to the `SQ` prefix plus 12 hexadecimal characters. If SePay leaves the code field empty because it uses a different pattern, Seatly accepts a single valid `SQ` code found in the transfer description.
   - Link the receiving bank account and confirm it supports notifications; accounts using only static NAPAS QR do not receive SePay notifications.
4. Local `localhost` cannot receive SePay notifications directly. Use a public HTTPS tunnel for development or deploy the API with HTTPS.
5. Send a SePay test notification or a small real transfer.

Legacy setting names are still accepted: `SEPAY_EXPECTED_GATEWAY` for `SEPAY_GATEWAY` and `PAYMENT_API_KEY` for `SEPAY_API_KEY`. Older setups that used `SEPAY_BANK_ACCOUNT` and `SEPAY_BANK_CODE` map to the receiving account saved in Seatly and the 6-digit `SEPAY_BANK_BIN`.

### How matching works

- A notification is accepted only after its source is verified. Test notifications are acknowledged without confirming payment, outgoing transfers are ignored, and duplicate notifications never add revenue twice.
- An incoming transfer is matched to the configured restaurant, bank code and gateway, receiving account, the active QR code of a payment group, the open group and table session, the group's current bill, exact amount, and the delivery status of the group's chargeable dishes.
- When every chargeable dish in the group has been delivered and everything matches, the transfer confirms payment for that group once, closes it, and frees the table only if it was the last open group.
- When money arrives before delivery for that group is complete, the transfer is kept for that group, the group stays open, new orders pause on every device in that group, and staff are notified. Other groups at the same table can keep ordering. Guests in the group can still follow dishes and call staff. When the last chargeable dish in the group is delivered, Seatly checks again and confirms payment once if everything still matches. If the group's bill changed or another transfer arrived, staff see a warning and the owner reviews the payment issue.
- A second transfer or any mismatch is saved for owner review. Only the Owner can list and resolve payment issues, with a reason, on the payment reconciliation screen. The screen combines confirmed payments, bank transfers not yet matched to a payment, and payment QR states, with date, type, and status filters, search, and paged results; each row shows the table and payment group when known, and search also matches the group name.

### Verification status

Automated tests use signed test notifications and cover keeping payment groups separate, moving dishes and whole order rounds between groups, paying groups separately, and SePay ordering pauses and automatic payment confirmation for a single group. Real bank-transfer notifications and 5,000 VND transfers were checked earlier in local development and staging with the previous single-bill flow. Production received a real notification retry that was saved as a payment issue and dismissed by the owner; no matched bank transfer has been verified in production yet. The multi-group update is currently on the `dev` branch and has not been deployed to staging or production. Live SePay test mode and production automatic confirmation are not verified against a real production transfer.

## Scripts

Run from the repository root:

| Command                                   | Description                                               |
| ----------------------------------------- | --------------------------------------------------------- |
| `pnpm --filter @seatly/api build`         | Build the API for production.                             |
| `pnpm --filter @seatly/api dev`           | Start the API in watch mode.                              |
| `pnpm --filter @seatly/api start`         | Start the API from the source.                            |
| `pnpm --filter @seatly/api start:dev`     | Same as watch mode.                                       |
| `pnpm --filter @seatly/api start:debug`   | Start watch mode with the debugger attached.              |
| `pnpm --filter @seatly/api start:prod`    | Run the built app from `dist/`.                           |
| `pnpm --filter @seatly/api lint`          | Check the code with ESLint; warnings fail the check.      |
| `pnpm --filter @seatly/api lint:fix`      | Fix lint issues automatically.                            |
| `pnpm --filter @seatly/api format`        | Format source, scripts, and tests with Prettier.          |
| `pnpm --filter @seatly/api format:check`  | Check formatting without changing files.                  |
| `pnpm --filter @seatly/api typecheck`     | Check TypeScript types.                                   |
| `pnpm --filter @seatly/api test`          | Run unit tests.                                           |
| `pnpm --filter @seatly/api test:watch`    | Run unit tests in watch mode.                             |
| `pnpm --filter @seatly/api test:cov`      | Run unit tests with coverage.                             |
| `pnpm --filter @seatly/api test:e2e`      | Run end-to-end tests.                                     |
| `pnpm --filter @seatly/api verify`        | Run formatting, lint, type checks, unit tests, and build. |
| `pnpm --filter @seatly/api benchmark:api` | Run the API benchmark script.                             |

Before running the API on its own, build the shared package with `pnpm --filter @seatly/shared build` and generate the database client with `pnpm --filter @seatly/api db:generate`. The root `pnpm local:setup` does both, applies database changes, and loads sample data; `pnpm local:start` starts the API and web app together.

## Testing

- **Unit tests:** Jest files matching `src/**/*.spec.ts`, run with `pnpm --filter @seatly/api test`.
- **End-to-end tests:** files in `test/*.e2e-spec.ts`. They cover sign-in, the full service flow, checkout and SePay, guardrails, menu and tables, orders and kitchen (including keeping payment groups separate and moving dishes or order rounds between groups), reports, service requests, and restaurant isolation. They need a prepared `DATABASE_URL` and `SEED_STAFF_PASSWORD`, create their own test data, and remove it afterward.

Run one end-to-end file at a time:

```bash
pnpm --filter @seatly/api test:e2e --runTestsByPath test/checkout.e2e-spec.ts --runInBand
```

GitHub Actions runs database client generation, lint, type checks, unit tests, and build. It does not apply database changes or run end-to-end tests because there is no PostgreSQL service in CI.

## Project structure

```text
apps/api/
├─ prisma/                Database schema, database changes, and sample data
├─ scripts/
│  └─ benchmark-api.ts    API benchmark script
├─ src/
│  ├─ routes/             Feature folders: endpoints, rules, data access, validation
│  ├─ shared/             Shared settings, access checks, logging, email, payment helpers
│  ├─ generated/prisma/   Generated database client (do not edit by hand)
│  ├─ app.module.ts       Connects feature modules and shared request handling
│  ├─ main.ts             Starts the server; sets security and API docs
│  └─ app.controller.ts   Health check endpoint
├─ test/                  End-to-end tests
├─ prisma.config.ts
├─ nest-cli.json
└─ package.json
```

## Troubleshooting

- **Server exits with `Invalid environment configuration`:** check `DATABASE_URL`, make sure `ACCESS_TOKEN_SECRET` is at least 32 characters, and use an allowed `NODE_ENV` value.
- **Database or connection errors:** check both database connection values, apply pending database changes, and confirm the database is reachable.
- **Seed fails:** use a `SEED_STAFF_PASSWORD` of at least 6 characters and apply database changes first.
- **`401` or `403` responses:** the route needs a valid staff or guest sign-in, or the account's role is not allowed.
- **`429` responses:** built-in rate limits allow 60 requests per minute and 200 requests per 2 minutes; sign-in has its own limit.
- **SePay notification rejected or ignored:** check the SePay settings, make sure the receiving account's bank code and gateway match, check the shared secret or API key, and confirm the transfer description contains one valid `SQ` code. Connect through an HTTPS tunnel during local development; check `logs/app.log` for details.
- **Image upload fails:** set `UPLOADTHING_TOKEN`; only JPEG, PNG, and WebP files up to 4 MB are accepted.
- **Shared code or database client missing:** run `pnpm --filter @seatly/shared build` and `pnpm --filter @seatly/api db:generate`.
