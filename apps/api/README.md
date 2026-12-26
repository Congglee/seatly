# Seatly API

`@seatly/api` is the NestJS 11 backend for Seatly. It exposes the REST API and Socket.IO gateway, owns the Prisma/PostgreSQL data model, and implements staff authentication, restaurant-scoped operations, table sessions and ordering, kitchen flow, checkout, cashier shifts, reporting, and optional SePay webhook reconciliation.

For the product overview, local setup, demo data, and screenshots, see the root [README](../../README.md). For frontend details, see [apps/web/README.md](../web/README.md).

## Capabilities

- **Staff authentication and access control:** email/password login with rate limiting, JWT access and refresh tokens, token rotation and logout, current profile read/update, role-based access for `Owner`, `Employee`, and `Kitchen`, and restaurant-scoped data access derived from the authenticated membership.
- **Restaurant operations:** staff accounts (create, edit, role, password reset, activate/deactivate), audit logs, restaurant limits (defaults: 30 tables, 60 menu items, 8 staff), menu categories/items/options and availability states, tables and static QR tokens, sessions and table moves, guest entry/join, order batches and items with status history, kitchen queue and performance stats, and service requests.
- **Checkout and reconciliation:** session bills, VietQR EMV QR generation and versioning, manual cash/VietQR confirmation, abandoning a session without payment, guest transfer reports, receiving bank account settings, cashier shifts, owner reconciliation summary and ledger, owner payment reviews, and reports overview.
- **Optional SePay integration:** signed webhook endpoint, transaction storage, duplicate protection, exact-match reconciliation, delivery-based auto-settlement, ordering pause on early payment, and owner-only exception resolution.
- **Realtime:** JWT-authenticated Socket.IO gateway with rooms for staff, kitchen, owners, and guest table sessions.
- **Supporting services:** UploadThing image uploads, optional Resend email configuration, Pino request logging, Swagger documentation, and a public health endpoint.

Staff login is the only authentication flow; self-registration, email verification, and password-reset-by-email endpoints are not implemented. Staff accounts are created by an owner or seeded from sample data.

## Architecture

Feature modules live under `src/routes/<domain>/`. Each module keeps routes and decorators in a controller, business rules in a service, Prisma access in a repository, Zod DTOs and models in feature files, and domain errors in an error file. Shared infrastructure lives in `src/shared`: validated environment config, guards and decorators, the Zod validation pipe, serializers and interceptors, exception filters, Prisma/hash/token/email services, and payment helpers.

```mermaid
flowchart LR
  Client["Web BFF / API client"] --> Controller["Controller<br/>routes, guards, Zod DTOs"]
  Controller --> Service["Service<br/>business rules"]
  Service --> Repo["Repository<br/>Prisma queries"]
  Repo --> DB[("PostgreSQL<br/>Neon adapter")]
  Service --> Gateway["RealtimeGateway<br/>Socket.IO rooms"]
  Gateway --> Sockets["Staff, kitchen, owner, and guest sockets"]
  SePay["SePay webhook"] --> Controller
```

### Request pipeline

- `main.ts` creates the NestJS app with raw-body support (needed for webhook signatures), Helmet, CORS enabled (`origin: true`), and `trust proxy` set to `loopback`. It mounts Swagger at `/docs` with Bearer auth and starts the server on `PORT`.
- `src/app.module.ts` registers the global `CustomZodValidationPipe`, `ZodSerializerInterceptor`, `JsonSerializeInterceptor`, `HttpExceptionFilter`, and rate-limiting guard. Global limits are 60 requests per minute and 200 requests per 2 minutes; login also uses `LoginRateLimitGuard`.
- `AuthenticationGuard` and `RolesGuard` are registered as global guards. `@IsPublic()` marks unauthenticated routes, `@Roles(...)` enforces staff roles, and `@UseGuards(GuestSessionGuard)` protects guest session routes.
- Responses are serialized through Zod schemas; validation and domain failures use standard NestJS HTTP exceptions (`401`, `403`, `404`, `409`, `422`, `429`).
- Pino logs request metadata and responses to `logs/app.log`, and is silent when `NODE_ENV=test`.
- Swagger UI at `/docs` documents request and response schemas with Bearer authorization.

### Staff and guest credentials

- **Staff:** `POST /auth/login` returns an access token and a refresh token. Protected routes expect `Authorization: Bearer <accessToken>`; the token payload carries the user, membership, restaurant, and role. Refresh tokens are stored hashed, rotated on `POST /auth/refresh-token`, and revoked on logout. Deactivated memberships and suspended restaurants are rejected on login, refresh, and profile reads.
- **Guest:** the guest entry flow calls `GET /guest/tables/:qrToken` and `POST /guest/sessions` to open or join the table's open session. The response includes a guest session token bound to the session ID. Protected guest routes expect `Authorization: Bearer <guestSessionToken>` and verify that the token's session ID matches the `:sessionId` parameter.
- All staff queries are scoped by the `restaurantId` from the authenticated membership; guest queries are scoped by the session's restaurant and session ID.

### Realtime

The Socket.IO gateway runs on the same HTTP server. Connections authenticate with a short-lived JWT in the handshake `auth.token`; tokens expire with a server-side timer.

- Staff obtain a token from `POST /realtime/token`; guests obtain one from `POST /guest/sessions/:sessionId/realtime-token`.
- Rooms: `restaurant:<restaurantId>:staff` (Owner and Employee), `restaurant:<restaurantId>:kitchen` (Owner and Kitchen), `restaurant:<restaurantId>:owner` (Owner), and `session:<sessionId>` (guests in that session).
- Event names and payload schemas are defined in `packages/shared/src/realtime.ts`: `order.batch.created`, `order.item.status_changed`, `service_request.created`, `service_request.updated`, `session.closed`, `session.table_moved`, `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed`, and `payment.review.changed`.

## Database and Prisma

Prisma 7 uses the Neon serverless adapter (`@prisma/adapter-neon`). The generated client is written to `src/generated/prisma`.

- `DATABASE_URL` is the pooled connection used at runtime.
- `DIRECT_URL` is the direct connection used by `prisma.config.ts` for Prisma CLI and migrations. If `DIRECT_URL` is empty, the Prisma config falls back to `DATABASE_URL`.
- `prisma/schema.prisma` defines the database schema and enums; `prisma/migrations/` holds SQL migrations; `prisma/seed.ts` seeds sample data.

Schema domains:

| Domain                    | Models                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| Identity and tenancy      | `User`, `RefreshToken`, `Restaurant`, `Membership`, `RestaurantSetting`, `RestaurantLimit`, `RestaurantPaymentAccount` |
| Menu and tables           | `DiningTable`, `MenuCategory`, `MenuItem`, `MenuOption`                                  |
| Sessions and orders       | `Session`, `SessionTableMove`, `OrderBatch`, `OrderItem`, `OrderItemOption`, `OrderItemStatusHistory` |
| Service                   | `ServiceRequest`                                                                         |
| Payments and shifts       | `Payment`, `PaymentQr`, `SepayTransaction`, `CashierShift`                               |
| Audit                     | `AuditLog`                                                                               |

### Database commands

Run from the repository root:

| Command                                              | Purpose                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `pnpm --filter @seatly/api db:validate`              | Validate the Prisma schema.                                             |
| `pnpm --filter @seatly/api db:format`                | Format the Prisma schema.                                               |
| `pnpm --filter @seatly/api db:generate`              | Generate the Prisma client into `src/generated/prisma`.                 |
| `pnpm --filter @seatly/api db:migrate`               | Create and apply a migration in development.                            |
| `pnpm --filter @seatly/api db:migrate:deploy`        | Apply pending migrations.                                               |
| `pnpm --filter @seatly/api db:seed`                  | Seed sample restaurants, staff accounts, menus, and tables.             |
| `pnpm --filter @seatly/api db:reset-demo`            | Reset and reseed only the sample tenants A, B, and C; use with care.    |

### Sample data

The seed creates three restaurants with deterministic accounts:

| Restaurant      | Tables | Purpose                                         |
| --------------- | ------ | ----------------------------------------------- |
| Quán A - Quota  | 30     | Limit and quota checks                          |
| Quán B - Demo   | 10     | Main single-restaurant demo                     |
| Quán C - Tenant | 30     | Restaurant-scoped data isolation checks         |

Each restaurant receives three staff accounts: `owner.<a|b|c>@seatly.local`, `employee.<a|b|c>@seatly.local`, and `kitchen.<a|b|c>@seatly.local`. Their password is the value of `SEED_STAFF_PASSWORD`. The seed also creates menu categories, dishes with images and options, and static table QR tokens.

`pnpm local:setup` at the repository root builds `@seatly/shared`, runs `db:generate`, applies migrations with `db:migrate:deploy`, and runs `db:seed`.

## Environment variables

Create `apps/api/.env` from `apps/api/.env.example`. The runtime config loader reads `.env` from the API working directory and validates it with Zod; values already present in `process.env` take precedence. Never commit `.env` or secrets.

| Variable               | Required                   | Notes                                                                                                                  |
| ---------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`             | No                         | `development`, `test`, `production`, or `staging`; default `development`.                                              |
| `PORT`                 | No                         | HTTP port; default `8080`.                                                                                             |
| `DATABASE_URL`         | Yes                        | Pooled PostgreSQL connection string used at runtime.                                                                    |
| `DIRECT_URL`           | Yes for migrations and CLI | Direct PostgreSQL connection used by Prisma CLI; the local setup script requires it.                                    |
| `ACCESS_TOKEN_SECRET`  | Yes                        | JWT signing secret; minimum 32 characters.                                                                              |
| `SEED_STAFF_PASSWORD`  | Required for seeding       | Staff account password used by the seed; minimum 6 characters. Not read by the runtime config schema.                   |
| `UPLOADTHING_TOKEN`    | Optional                   | Needed for image upload through `POST /uploads/images`.                                                                 |
| `RESEND_API_KEY`       | Optional                   | Resend API key for the shared email service.                                                                            |
| `MAIL_FROM`            | Optional                   | Verified sender for the shared email service, for example `Seatly <onboarding@resend.dev>`.                            |
| `SEPAY_ENABLED`        | Optional                   | Disabled unless set to `true` or `1`.                                                                                   |
| `SEPAY_RESTAURANT_ID`  | When SePay is enabled      | UUID of the single restaurant that owns the configured webhook.                                                         |
| `SEPAY_BANK_BIN`       | When SePay is enabled      | 6-digit bank BIN matching the receiving account saved in Seatly settings.                                               |
| `SEPAY_GATEWAY`        | When SePay is enabled      | Exact SePay `gateway` value, for example `Vietcombank`. Legacy alias: `SEPAY_EXPECTED_GATEWAY`.                         |
| `SEPAY_WEBHOOK_SECRET` | One auth method required   | HMAC-SHA256 secret, minimum 16 characters.                                                                              |
| `SEPAY_API_KEY`        | One auth method required   | API key alternative to HMAC. Legacy alias: `PAYMENT_API_KEY`.                                                          |

If both `SEPAY_WEBHOOK_SECRET` and `SEPAY_API_KEY` are set, either authentication method is accepted. The shared email service is configured through Resend, but current authentication endpoints do not send email.

## API overview

Local base URL: `http://localhost:8080`. Swagger at `/docs` is the complete reference for request and response shapes.

- `GET /health` returns `{ "status": "ok", "service": "seatly-api", "timestamp": "<ISO date>" }` without authentication.
- Staff routes use `Authorization: Bearer <accessToken>`.
- Guest routes marked "Guest token" use `Authorization: Bearer <guestSessionToken>` with the matching session ID in the path.
- SePay webhook routes are public but require HMAC or API key authentication; disabled or misconfigured webhooks are rejected.

| Group                 | Representative endpoints                                                                                             | Access                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Health                | `GET /health`                                                                                                        | Public                                          |
| Auth                  | `POST /auth/login`, `POST /auth/refresh-token`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`               | Public login/refresh; staff bearer for the rest; `PATCH /auth/me` for Owner/Employee |
| Accounts              | `GET /accounts`, `POST /accounts`, `PATCH /accounts/:id`                                                             | Owner                                           |
| Audit                 | `GET /audit-logs`                                                                                                    | Owner                                           |
| Settings              | `GET /settings/limits`, `GET /settings/payment-account`, `PUT /settings/payment-account`                             | Owner                                           |
| Menu                  | `/menu/categories`, `/menu/items`, `/menu/items/:id/status`, `/menu/items/:id/options`, `/menu/options/:id`          | Staff reads; Owner/Employee writes; Kitchen may update item status |
| Tables                | `GET /tables`, `GET /tables/:id`, `POST /tables`, `PATCH /tables/:id`                                               | Owner, Employee                                 |
| Sessions              | `POST /sessions`, `GET /sessions/:id`, `PATCH /sessions/:id/display-name`, `PATCH /sessions/:id/table`              | Owner, Employee                                 |
| Guest entry           | `GET /guest/tables/:qrToken`, `POST /guest/sessions`, `GET /guest/sessions/:sessionId`, `GET /guest/sessions/:sessionId/menu`, `GET /guest/sessions/:sessionId/payment-result`, `POST /guest/sessions/:sessionId/realtime-token` | Public entry; Guest token for session routes |
| Orders and kitchen    | `POST/GET /guest/sessions/:sessionId/orders`, `POST /guest/sessions/:sessionId/order-items/:itemId/cancel`, `GET /orders`, `PATCH /orders/items/:id/status`, `GET /kitchen/queue`, `GET /kitchen/stats`, `PATCH /kitchen/items/:id/status` | Guest token; Owner/Employee for orders; Owner/Kitchen for kitchen |
| Service requests      | `POST/GET /guest/sessions/:sessionId/service-requests`, `POST /guest/sessions/:sessionId/service-requests/:requestId/cancel`, `GET /service-requests`, `PATCH /service-requests/:id/status` | Guest token; Owner/Employee for staff routes |
| Checkout              | `GET /sessions/:id/bill`, `GET/POST /sessions/:id/payment-qr`, `POST /sessions/:id/payment`, `POST /sessions/:id/abandon`, `GET /guest/sessions/:sessionId/payment-qr`, `POST /guest/sessions/:sessionId/payment-qr/:qrId/report-transfer` | Owner/Employee; Guest token for guest routes |
| Cashier shifts        | `GET /cashier-shifts/current`, `POST /cashier-shifts/open`, `POST /cashier-shifts/:id/close`, `GET /cashier-shifts` | Owner, Employee                                |
| Payment reviews       | `GET /payment-reviews`, `POST /payment-reviews/:id/resolve`                                                          | Owner                                           |
| Reconciliation        | `GET /reconciliation/summary`, `GET /reconciliation/ledger`                                                          | Owner                                           |
| Reports               | `GET /reports/overview`                                                                                              | Owner                                           |
| Uploads               | `POST /uploads/images` (JPEG, PNG, or WebP, up to 4 MB)                                                              | Owner, Employee                                 |
| Realtime token        | `POST /realtime/token`                                                                                               | Staff                                           |
| SePay webhooks        | `POST /webhooks/sepay`, `POST /sepay/webhook`, `POST /payments/sepay/webhook`                                        | Public, signature or API key verified           |

## Payments and SePay reconciliation

### Manual cash and VietQR

- The bill includes only billable items; `CANCELLED` and `REJECTED` items are excluded. Checkout warns about items that are not yet `SERVED`.
- Only `Owner` or `Employee` can confirm payment. A guest's transfer report only informs staff and never settles the bill.
- The amount received is stored separately from the amount due. Any shortfall or overpayment requires a reason.
- A session can have at most one confirmed payment. Confirmation closes the session, frees the table, and records the received amount on the confirmation date in `Asia/Ho_Chi_Minh`.
- Abandoning an unpaid session closes it as `ABANDONED_UNPAID`; the bill is retained but the amount is not counted as revenue.
- A session with an unresolved SePay transaction cannot be manually settled or abandoned until the owner resolves the exception.
- VietQR payloads follow the EMV format. QR codes do not expire on a timer yet; "Hết hiệu lực" reflects `invalidatedAt`.

### Cashier shifts

- Each restaurant has at most one open cashier shift. `Owner` or `Employee` can open a shift; the opener or any `Owner` can close it.
- Shift totals count confirmed payments by `confirmedAt`: cash revenue, expected cash in the drawer, transfer revenue, total revenue, counted cash, and the difference with a required reason when counts do not match.
- Pending SePay transfers received during the current shift are shown separately and are not included in a closed shift snapshot; the shift screen warns that they will count toward the shift that is open when payment is confirmed.
- An open shift that crosses a Vietnam calendar day or stays open for 16 hours is marked overdue and warns staff in the shift card and close dialog. It is never closed automatically and still blocks opening another shift until the opener or an `Owner` closes it.
- Closed shifts spanning two or more Vietnam calendar days include a per-day revenue breakdown.

### SePay webhook setup

SePay reconciliation is disabled by default. To connect a real bank account and SePay webhook:

1. In Seatly as `Owner`, open **Cài đặt → Nhận tiền** and save the receiving bank account: 6-digit `bankBin`, `accountNumber`, `accountHolderName`, and enable it. The account must be the bank account linked to the SePay configuration and must match `SEPAY_BANK_BIN` and `SEPAY_GATEWAY`.
2. Add the SePay values to `apps/api/.env` (never commit them): `SEPAY_ENABLED=true`, `SEPAY_RESTAURANT_ID`, `SEPAY_BANK_BIN`, `SEPAY_GATEWAY`, and either `SEPAY_WEBHOOK_SECRET` or `SEPAY_API_KEY`. For sample data, use Quán B's restaurant UUID from the database or seed for `SEPAY_RESTAURANT_ID`.
3. In SePay's webhook dashboard, create a **money in** webhook pointing to your public HTTPS API at `https://<public-api-host>/webhooks/sepay` (legacy-compatible paths `/sepay/webhook` and `/payments/sepay/webhook` are also accepted):
   - Authentication: HMAC-SHA256 with the same `SEPAY_WEBHOOK_SECRET`, or API Key with the same key.
   - JSON payload.
   - Payment-code recognition with prefix `SQ` and 12 hexadecimal suffix characters. If SePay leaves `code` empty because its configured pattern uses a different prefix, Seatly accepts a single unique valid `SQ` code found in `content`.
   - Link the receiving bank account and confirm it supports webhooks; accounts using only static NAPAS QR do not receive SePay webhooks.
4. Local `localhost` cannot receive SePay webhooks directly. Use a public HTTPS tunnel for development or deploy the API behind HTTPS.
5. Send a SePay test notification or make a small real transfer.

Legacy environment mappings: `SEPAY_BANK_ACCOUNT` corresponds to the receiving account saved in Seatly settings, `SEPAY_BANK_CODE` is represented by the 6-digit `SEPAY_BANK_BIN`, `SEPAY_EXPECTED_GATEWAY` is accepted for `SEPAY_GATEWAY`, and `PAYMENT_API_KEY` is accepted for `SEPAY_API_KEY`.

### Webhook authentication and matching

- **HMAC-SHA256:** send `X-SePay-Signature: sha256=<hex>` and `X-SePay-Timestamp: <unix seconds>`. The signature is computed over `${timestamp}.${rawBody}` using `SEPAY_WEBHOOK_SECRET`; timestamps more than 300 seconds away from server time are rejected.
- **API key:** send `Authorization: Apikey <key>` (a `Bearer <key>` header is also accepted) using `SEPAY_API_KEY` or legacy `PAYMENT_API_KEY`.
- Config is valid only when `SEPAY_ENABLED` is `true` or `1`, `SEPAY_RESTAURANT_ID` is a UUID, `SEPAY_BANK_BIN` is 6 digits, `SEPAY_GATEWAY` is non-empty, and either a valid secret (minimum 16 characters) or API key is configured.
- SePay test payloads are acknowledged without settlement; outgoing transfers are ignored.
- A verified incoming transfer is stored and matched against the single configured restaurant, the configured gateway and bank BIN, the receiving account, an active payment QR version, the open session, the current bill, the exact amount, and delivery state.
- Duplicate notifications are idempotent and never add revenue twice. A second actual transfer or another mismatch is stored for review.
- **When all billable items are already `SERVED` and everything matches:** the transfer settles the session once, closes it, and frees the table.
- **When funds arrive before delivery is complete:** the transaction is retained, the session stays open, new orders are paused across all devices, and staff are notified. Guests can still track dishes and call staff. When the server marks the final billable dish `SERVED`, Seatly rechecks the match and settles once if everything still matches; if the bill changed or another transfer arrived, staff see a warning and the owner reviews the exception.
- Only `Owner` can list and resolve payment exceptions, with a reason, through `GET /payment-reviews` and `POST /payment-reviews/:id/resolve`. The owner page at `/manage/payment-reviews` (title **Đối soát giao dịch**) combines confirmed payments, unsettled bank transactions, and payment QR states with date-range summaries, type/status filters, search by QR/payment reference, table, guest, or bank transaction ID, and cursor pagination.

### Verification status

Automated tests use signed synthetic webhooks. The integration has also been verified with real SePay webhooks and 5,000 VND transfers in local development and staging. Production received a real webhook retry that was stored as a review exception and handled by the owner; no matched production transfer has been verified yet. Live SePay Test mode and production auto-settlement remain unverified until a matched production transfer is observed.

## Scripts

Run from the repository root:

| Command                                          | Description                                                                       |
| ------------------------------------------------ | --------------------------------------------------------------------------------- |
| `pnpm --filter @seatly/api build`                | Compile the NestJS app into `dist/`.                                              |
| `pnpm --filter @seatly/api dev`                  | Start the API in watch mode.                                                      |
| `pnpm --filter @seatly/api start`                | Start the compiled app with `nest start`.                                         |
| `pnpm --filter @seatly/api start:dev`            | Alias for watch mode.                                                             |
| `pnpm --filter @seatly/api start:debug`          | Start watch mode with the Node inspector.                                         |
| `pnpm --filter @seatly/api start:prod`           | Run `node dist/main`.                                                             |
| `pnpm --filter @seatly/api lint`                 | Run ESLint with zero allowed warnings.                                            |
| `pnpm --filter @seatly/api lint:fix`             | Auto-fix lint issues.                                                             |
| `pnpm --filter @seatly/api format`               | Format source, scripts, and tests with Prettier.                                  |
| `pnpm --filter @seatly/api format:check`         | Check formatting without writing.                                                 |
| `pnpm --filter @seatly/api typecheck`            | Run `tsc --noEmit`.                                                               |
| `pnpm --filter @seatly/api test`                 | Run Jest unit tests with `--runInBand`.                                           |
| `pnpm --filter @seatly/api test:watch`           | Run Jest in watch mode.                                                           |
| `pnpm --filter @seatly/api test:cov`             | Run Jest with coverage output.                                                    |
| `pnpm --filter @seatly/api test:e2e`             | Run E2E specs with `test/jest-e2e.json`.                                          |
| `pnpm --filter @seatly/api verify`               | Run format check, lint check, typecheck, unit tests, and build.                   |
| `pnpm --filter @seatly/api benchmark:api`        | Run the API benchmark script.                                                     |

Before running the API on its own, build `@seatly/shared` and generate the Prisma client. The root `pnpm local:setup` does both, applies migrations, and seeds the sample data; `pnpm local:start` starts the API and web app together.

## Testing

- **Unit tests:** Jest specs matching `src/**/*.spec.ts`, run with `pnpm --filter @seatly/api test`.
- **E2E tests:** specs in `test/*.e2e-spec.ts`: `app`, `auth`, `demo-flow`, `checkout`, `guardrails`, `menu-tables`, `order-kitchen`, `reports`, `service-requests`, and `tenant-isolation`. They require a migrated `DATABASE_URL` and `SEED_STAFF_PASSWORD`, create isolated fixtures, and remove them afterward.

Run one E2E spec at a time:

```bash
pnpm --filter @seatly/api test:e2e --runTestsByPath test/checkout.e2e-spec.ts --runInBand
```

CI runs `db:generate`, `lint`, `typecheck`, `test`, and `build`; it does not run migrations or E2E tests because no PostgreSQL service is provisioned.

## Project structure

```text
apps/api/
├─ prisma/
│  ├─ schema.prisma       Database schema and enums
│  ├─ migrations/         SQL migrations
│  └─ seed.ts             Sample tenants, staff, menu, and tables
├─ scripts/
│  └─ benchmark-api.ts    API benchmark script
├─ src/
│  ├─ routes/             Feature modules (controller, service, repo, DTO, model, error)
│  ├─ shared/             Config, guards, decorators, pipes, filters, payment helpers, services
│  ├─ generated/prisma/   Generated Prisma client (not edited by hand)
│  ├─ app.module.ts       Root module and global providers
│  ├─ main.ts             Bootstrap, Helmet/CORS, Swagger, port
│  └─ app.controller.ts   Health endpoint
├─ test/                  E2E specs and Jest E2E config
├─ prisma.config.ts
├─ nest-cli.json
└─ package.json
```

## Troubleshooting

- **Boot fails with "Invalid environment configuration":** check `DATABASE_URL` and that `ACCESS_TOKEN_SECRET` is at least 32 characters; `NODE_ENV` must be one of the allowed values.
- **Prisma migration or connection errors:** verify `DIRECT_URL` and `DATABASE_URL`, confirm migrations were applied with `db:migrate:deploy`, and make sure the database is reachable.
- **Seed fails:** set `SEED_STAFF_PASSWORD` to at least 6 characters and apply migrations first.
- **`401` or `403` responses:** check whether the route expects a staff access token, a guest session token bound to the session ID, or a role that the account does not have.
- **`429` responses:** global throttling allows 60 requests per minute and 200 requests per 2 minutes; login has its own rate limit.
- **SePay webhook rejected or ignored:** check `SEPAY_ENABLED`, all required SePay variables, that the receiving account's bank BIN and gateway match the configuration, the signature or API key header, the endpoint path, and that the transfer content contains exactly one valid `SQ` code. For local development, use an HTTPS tunnel; check `logs/app.log` for details.
- **Image upload fails:** set `UPLOADTHING_TOKEN`; only JPEG, PNG, and WebP files up to 4 MB are accepted.
- **API cannot find `@seatly/shared` or Prisma client:** run `pnpm --filter @seatly/shared build` and `pnpm --filter @seatly/api db:generate`.
