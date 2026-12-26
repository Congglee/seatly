# Seatly API

`@seatly/api` is the backend for Seatly, built with NestJS 11, Prisma, and PostgreSQL. It provides the data and live updates used by the web app, handles staff accounts and restaurant data, and runs the table, ordering, kitchen, payment, and reporting rules.

For the product overview, local setup, demo data, and screenshots, see the root [README](../../README.md). For frontend details, see [apps/web/README.md](../web/README.md).

## What the API handles

- **Staff accounts and access:** email and password sign-in, roles (`Owner`, `Employee`, `Kitchen`), account creation and updates, password resets, restaurant limits, and keeping each restaurant's data separate.
- **Menu and tables:** categories, dishes, options, availability, dish photos, tables, and static QR codes.
- **Table visits and ordering:** guest entry from a table QR code, order rounds, dish status and history, kitchen queue and performance, service requests, and moving a visit between tables.
- **Checkout and payments:** bills, cash and VietQR confirmation, guest transfer reports, payment QR codes, cashier shifts, payment reconciliation, and owner reports.
- **Optional SePay matching:** checks incoming bank transfers, matches them to the right table and bill, settles delivered visits automatically, pauses new orders when money arrives early, and saves exceptions for owner review.
- **Supporting features:** live updates, image uploads, optional email setup, request logging, interactive API documentation, and a health check.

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

Staff sign in with email and password and receive a short-lived access token plus a refresh token. Each account belongs to one restaurant and has one role; every staff request is limited to that restaurant's data. Guests do not sign in; they get access only to their table visit through a session token tied to that visit.

Requests are validated before reaching business logic, and protected routes check the caller's role or table access. Requests are also rate-limited. Backend logs are written to `logs/app.log`. Never commit `.env` or secrets.

### Live updates

Open screens receive live changes for orders, kitchen updates, service requests, tables, payments, and payment reviews through a Socket.IO connection. Staff connections receive updates for their restaurant and role; guest connections receive updates for their table visit only.

## Database

The API uses PostgreSQL through Prisma. The schema is in `prisma/schema.prisma`, database changes are in `prisma/migrations`, and sample data is created by `prisma/seed.ts`. The generated Prisma client in `src/generated/prisma` should not be edited by hand.

| Area                    | What it stores                                                               |
| ----------------------- | ---------------------------------------------------------------------------- |
| Restaurants and staff   | Restaurants, staff accounts, roles, settings, limits, and receiving accounts |
| Menu and tables         | Menu categories, dishes, options, tables, and QR codes                       |
| Table visits and orders | Table visits, order rounds, dishes, options, status history, and table moves |
| Service requests        | Calls for staff and bill requests from guests                                |
| Payments and shifts     | Confirmed payments, payment QR codes, SePay transfers, and cashier shifts    |
| Audit log               | History of important changes                                                 |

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
| `pnpm --filter @seatly/api db:reset-demo`     | Reset and reload only sample restaurants A, B, and C; use with care. |

### Sample data

The seed creates three restaurants:

| Restaurant      | Tables | Used for               |
| --------------- | ------ | ---------------------- |
| Quán A - Quota  | 30     | Limit checks           |
| Quán B - Demo   | 10     | Main demo              |
| Quán C - Tenant | 30     | Data separation checks |

Each restaurant has three staff accounts: `owner.b@seatly.local`, `employee.b@seatly.local`, and `kitchen.b@seatly.local`. Replace `b` with `a` or `c` for the other sample restaurants. The password is the value of `SEED_STAFF_PASSWORD`. The seed also creates menu categories, dishes with photos and options, and table QR codes.

`pnpm local:setup` at the repository root builds the shared package, regenerates the database client, applies database changes, and loads the sample data.

## Environment variables

Copy `apps/api/.env.example` to `apps/api/.env` and fill the values. The app checks required settings at startup. Never commit `.env` or secrets.

| Variable               | Required                   | Notes                                                                                                 |
| ---------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `NODE_ENV`             | No                         | `development`, `test`, `production`, or `staging`; default `development`.                             |
| `PORT`                 | No                         | Server port; default `8080`.                                                                          |
| `DATABASE_URL`         | Yes                        | PostgreSQL connection string used by the app.                                                         |
| `DIRECT_URL`           | Yes for migrations and CLI | Direct PostgreSQL connection for migrations and database scripts; the local setup script requires it. |
| `ACCESS_TOKEN_SECRET`  | Yes                        | Secret used to sign staff sign-in tokens; at least 32 characters.                                     |
| `SEED_STAFF_PASSWORD`  | For seeding                | Password for sample staff accounts; at least 6 characters. Only used by the seed script.              |
| `UPLOADTHING_TOKEN`    | Optional                   | Needed for image uploads.                                                                             |
| `RESEND_API_KEY`       | Optional                   | Email service key; current sign-in flow does not send email.                                          |
| `MAIL_FROM`            | Optional                   | Sender address for email, for example `Seatly <onboarding@resend.dev>`.                               |
| `SEPAY_ENABLED`        | Optional                   | Off unless set to `true` or `1`.                                                                      |
| `SEPAY_RESTAURANT_ID`  | When SePay is enabled      | Restaurant ID (UUID) that receives the SePay notifications.                                           |
| `SEPAY_BANK_BIN`       | When SePay is enabled      | 6-digit bank code matching the receiving account in Seatly settings.                                  |
| `SEPAY_GATEWAY`        | When SePay is enabled      | Exact bank gateway name SePay sends, for example `Vietcombank`; `SEPAY_EXPECTED_GATEWAY` also works.  |
| `SEPAY_WEBHOOK_SECRET` | One auth method required   | Shared secret for SePay signatures; at least 16 characters.                                           |
| `SEPAY_API_KEY`        | One auth method required   | API key alternative to the shared secret; `PAYMENT_API_KEY` also works.                               |

If both `SEPAY_WEBHOOK_SECRET` and `SEPAY_API_KEY` are set, either method is accepted. The shared email service is set up through Resend, but current sign-in endpoints do not send email.

## API overview

Local API address: `http://localhost:8080`. Interactive API documentation is at `http://localhost:8080/docs`, with full request and response details.

| Area                          | Route prefix                                      | Who can use it                                                 |
| ----------------------------- | ------------------------------------------------- | -------------------------------------------------------------- |
| Health check                  | `/health`                                         | Anyone                                                         |
| Sign-in and profile           | `/auth`                                           | Public sign-in and refresh; staff for the rest                 |
| Staff accounts, limits, audit | `/accounts`, `/settings`, `/audit-logs`           | Owner                                                          |
| Menu and tables               | `/menu`, `/tables`                                | Staff by role                                                  |
| Guest entry                   | `/guest`                                          | Guests with a table QR code                                    |
| Orders, kitchen, service      | `/orders`, `/kitchen`, `/service-requests`        | Guests for their visit; staff by role                          |
| Checkout and shifts           | `/sessions`, `/cashier-shifts`                    | Owner and Employee; guests for payment QR and transfer reports |
| Payments and reports          | `/payment-reviews`, `/reconciliation`, `/reports` | Owner                                                          |
| Image uploads                 | `/uploads/images`                                 | Owner and Employee; JPEG, PNG, or WebP up to 4 MB              |
| Live updates                  | `/realtime/token`                                 | Staff                                                          |
| SePay notifications           | `/webhooks/sepay` (plus legacy paths)             | SePay, checked by signature or API key                         |

Staff routes use a staff sign-in token. Guest routes for a table visit use the guest's visit token and only work for that visit. SePay notification paths accept signed requests using the shared secret or an API key; exact headers and payloads are covered in the API code and tests.

## Payments and SePay reconciliation

### Manual cash and VietQR

- The bill includes only chargeable dishes; canceled and rejected dishes are left out. Checkout warns when some dishes have not been delivered yet.
- Only an `Owner` or `Employee` can confirm payment. A guest's report that they transferred money only notifies staff and never settles the bill by itself.
- The amount received is stored separately from the amount due. Any shortfall or overpayment requires a reason.
- A table visit can have at most one confirmed payment. Confirming it closes the visit, frees the table, and records the amount on that date in Vietnam time.
- Leaving without paying closes the visit as unpaid. The bill is kept, but the amount does not count as revenue.
- A visit with an unresolved SePay transfer cannot be settled or closed as unpaid manually until the owner resolves the issue.
- Payment QR codes do not expire by time yet; they become invalid when replaced or when the visit closes.

### Cashier shifts

- Each restaurant has at most one open cashier shift. `Owner` or `Employee` can open one; the person who opened it or any `Owner` can close it.
- Shift totals count confirmed payments by confirmation time: cash revenue, cash expected in the drawer, transfer revenue, total revenue, counted cash, and the difference with a required reason when the count does not match.
- Pending SePay transfers received during the current shift are shown separately and are not included in a closed shift. The shift screen explains that they count toward whichever shift is open when payment is confirmed.
- An open shift that crosses a Vietnam calendar day or stays open for 16 hours shows an overdue warning in the shift card and close dialog. It is never closed automatically and blocks opening another shift until it is closed.
- Closed shifts spanning two or more Vietnam calendar days show revenue for each day.

### SePay setup

SePay matching is off by default. To connect a bank account:

1. In Seatly as `Owner`, open **Settings → Receiving money** and save the receiving bank account: 6-digit bank code, account number, account holder name, and enable it. This account must match the SePay bank code and gateway settings.
2. Add the SePay values to `apps/api/.env` (never commit them): `SEPAY_ENABLED=true`, `SEPAY_RESTAURANT_ID`, `SEPAY_BANK_BIN`, `SEPAY_GATEWAY`, and either `SEPAY_WEBHOOK_SECRET` or `SEPAY_API_KEY`. For the demo restaurant, use Quán B's restaurant ID from the database or sample data.
3. In SePay's dashboard, create a **money in** notification (webhook) pointing to your public HTTPS API at `https://<public-api-host>/webhooks/sepay` (`/sepay/webhook` and `/payments/sepay/webhook` also work):
   - Use the same shared secret to sign notifications, or use API key authentication.
   - Use JSON payloads.
   - Set payment code recognition to the `SQ` prefix plus 12 hexadecimal characters. If SePay leaves the code field empty because it uses a different pattern, Seatly accepts a single valid `SQ` code found in the transfer description.
   - Link the receiving bank account and confirm it supports notifications; accounts using only static NAPAS QR do not receive SePay notifications.
4. Local `localhost` cannot receive SePay notifications directly. Use a public HTTPS tunnel for development or deploy the API with HTTPS.
5. Send a SePay test notification or a small real transfer.

Legacy setting names are still accepted: `SEPAY_EXPECTED_GATEWAY` for `SEPAY_GATEWAY` and `PAYMENT_API_KEY` for `SEPAY_API_KEY`. Older setups that used `SEPAY_BANK_ACCOUNT` and `SEPAY_BANK_CODE` map to the receiving account saved in Seatly and the 6-digit `SEPAY_BANK_BIN`.

### How matching works

- A notification is accepted only after its source is verified. Test payloads are acknowledged without settlement, outgoing transfers are ignored, and duplicate notifications never add revenue twice.
- An incoming transfer is matched to the configured restaurant, bank code and gateway, receiving account, current payment QR code, open table visit, current bill, exact amount, and delivery status.
- When every chargeable dish has been delivered and everything matches, the transfer settles the visit once, closes it, and frees the table.
- When money arrives before delivery is complete, the transfer is kept, the visit stays open, new orders pause on all devices, and staff are notified. Guests can still follow dishes and call staff. When the last chargeable dish is delivered, Seatly checks again and settles once if everything still matches. If the bill changed or another transfer arrived, staff see a warning and the owner reviews the exception.
- A second transfer or any mismatch is saved for review. Only the `Owner` can list and resolve payment issues, with a reason, on the payment reconciliation screen (title **Đối soát giao dịch**). The screen combines confirmed payments, unsettled bank transfers, and payment QR states, with date filters, type and status filters, search, and paged results.

### Verification status

Automated tests use signed test notifications. The flow has also been checked with real SePay notifications and 5,000 VND transfers in local development and staging. Production received a real notification retry that was saved as a review exception and handled by the owner; no matched production transfer has been verified yet. Live SePay test mode and production auto-settlement are not yet verified against a real production transfer.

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
- **End-to-end tests:** files in `test/*.e2e-spec.ts`. They cover sign-in, the full demo flow, checkout and SePay, guardrails, menu and tables, orders and kitchen, reports, service requests, and restaurant isolation. They need a migrated `DATABASE_URL` and `SEED_STAFF_PASSWORD`, create their own test data, and remove it afterward.

Run one end-to-end file at a time:

```bash
pnpm --filter @seatly/api test:e2e --runTestsByPath test/checkout.e2e-spec.ts --runInBand
```

GitHub Actions runs database client generation, lint, type checks, unit tests, and build. It does not run migrations or end-to-end tests because there is no PostgreSQL service in CI.

## Project structure

```text
apps/api/
├─ prisma/
│  ├─ schema.prisma       Database schema and enums
│  ├─ migrations/         Database change scripts
│  └─ seed.ts             Sample restaurants, staff, menu, and tables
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
- **Database migration or connection errors:** check both database connection values, apply pending migrations, and confirm the database is reachable.
- **Seed fails:** use a `SEED_STAFF_PASSWORD` of at least 6 characters and apply migrations first.
- **`401` or `403` responses:** the route needs a valid staff or guest token, or the account's role is not allowed.
- **`429` responses:** built-in rate limits allow 60 requests per minute and 200 requests per 2 minutes; sign-in has its own limit.
- **SePay notification rejected or ignored:** check `SEPAY_ENABLED` and the other SePay settings, make sure the receiving account's bank code and gateway match, check the shared secret or API key, and confirm the transfer description contains one valid `SQ` code. Connect through an HTTPS tunnel during local development; check `logs/app.log` for details.
- **Image upload fails:** set `UPLOADTHING_TOKEN`; only JPEG, PNG, and WebP files up to 4 MB are accepted.
- **Shared code or database client missing:** run `pnpm --filter @seatly/shared build` and `pnpm --filter @seatly/api db:generate`.
