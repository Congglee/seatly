# Seatly

Seatly is a QR ordering, kitchen coordination, and table checkout web app for one family restaurant in one location. Guests order across multiple rounds from their phones, kitchen staff prepare and mark dishes ready, servers deliver and collect payment, and the owner reviews daily revenue and payment exceptions.

See [PRODUCT.md](PRODUCT.md) for the product scope and `.zen/knowledge/domain/` for the accepted business rules and decisions.

## Stack

- **Web:** Next.js 15, React 19, TanStack Query, Socket.IO client.
- **API:** NestJS 11, Prisma 7, PostgreSQL (Neon adapter), Zod contracts shared through `packages/shared`.
- **Runtime:** Node.js >= 24.19, pnpm >= 11.5.

## Run locally

Requires Node.js >= 24.19 and pnpm >= 11.5.

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create `apps/api/.env` from `apps/api/.env.example` and fill `DATABASE_URL`, `DIRECT_URL`, `ACCESS_TOKEN_SECRET`, and `SEED_STAFF_PASSWORD`. Optional email and upload variables are only needed for those features.

3. Create `apps/web/.env.local` from `apps/web/.env.example` (or use `apps/web/.env`):

   ```dotenv
   NEXT_PUBLIC_API_URL=http://localhost:8080
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

4. Prepare the local database and shared package:

   ```bash
   pnpm local:setup
   ```

   This builds `@seatly/shared`, generates the Prisma client, applies migrations, and seeds the three sample restaurants. `pnpm --filter @seatly/api db:reset-demo` resets and reseeds only the sample tenants A/B/C; use it only on a database whose sample data may be reset.

5. Start the API and web app together:

   ```bash
   pnpm local:start
   ```

   Open `http://localhost:3000`. The API runs at `http://localhost:8080`; Swagger is at `/docs`. You can also run the individual commands manually (`pnpm --filter @seatly/shared build`, `pnpm --filter @seatly/api db:migrate:deploy`, `pnpm --filter @seatly/api db:seed`, and `pnpm dev`).

## Demo data and roles

The seed creates three sample restaurants with deterministic accounts. For a single-restaurant demo, use **Quán B - Demo** (10 tables) and sign in with:

- Owner: `owner.b@seatly.local`
- Employee: `employee.b@seatly.local`
- Kitchen: `kitchen.b@seatly.local`

The password is the value of `SEED_STAFF_PASSWORD`. Sample A and C exist to verify restaurant-scoped access. The tables page prints static table QR codes. The staff account screen uses the accounts API to create, edit, change roles, reset passwords, and inactivate or reactivate accounts within the restaurant's staff limit. The profile form (display name and avatar) saves through `PATCH /auth/me`; changing a password from the settings page shows guidance only, so use the password-reset action in staff account management instead.

Recommended demo flow on a fresh table:

1. Two guest browser sessions scan the same table QR and submit separate order rounds.
2. Kitchen accepts items, rejects one unavailable item with a reason, prepares the rest, and marks them `READY`; the kitchen screen groups identical dishes and shows queue alerts and today's performance.
3. Employee serves the dishes, responds to a `CALL_STAFF` request, opens checkout, confirms cash or manually verified VietQR, and checks that the table is free and the owner's report increases by the amount received.
4. Employee or Owner opens a cashier shift at `/manage/cashier-shifts`, reviews shift totals, closes the shift with counted cash, and checks that the owner's reconciliation ledger still matches confirmed payments. Pending SePay transfers from the current shift are shown separately and are recognized only in the shift that is open when payment is confirmed. An open shift crossing midnight in Vietnam time or staying open for 16 hours shows an overdue warning but is never closed automatically; history for a closed multi-day shift includes a per-day revenue breakdown.

## Payment modes

### Manual cash and VietQR (default)

The checkout dialog totals billable items, warns about items not yet `SERVED`, and requires a reason for underpayment or overpayment. A guest's “I have transferred” report only informs staff; it does not settle the session. Only `Owner` and `Employee` can confirm payment. Sessions with an unresolved SePay transaction cannot be manually settled or abandoned until the owner resolves it.

### Real SePay webhook reconciliation (optional)

The API contains real VietQR EMV generation, a real HTTPS webhook endpoint, duplicate protection, delivery-based auto-settlement, ordering pause, and owner-only exception review. It is **disabled by default** by `SEPAY_ENABLED=false`. Automated checks use signed synthetic webhooks; the integration has also been verified with real SePay webhooks and 5,000 VND transfers in local development and staging. Production received a real webhook retry and stored a review exception handled by the owner; no matched production transfer has been verified yet. Each deployed environment uses its own migration, receiving account configuration, and webhook endpoint.

The owner-only reconciliation page at `/manage/payment-reviews` (route kept) is titled **Đối soát giao dịch** and combines confirmed payments, unsettled bank transactions, and payment QR states. It provides date-range summaries, type/status filters, search by QR/payment reference, table, guest, or bank transaction ID, and cursor pagination. QR codes do not expire automatically yet; “Hết hiệu lực” reflects `invalidatedAt`.

To connect a real bank account and SePay webhook:

1. In Seatly as `Owner`, open **Cài đặt → Nhận tiền** and save the real receiving bank account: 6-digit `bankBin`, `accountNumber`, `accountHolderName`, and enable it. The account must be the bank account linked to the SePay configuration.
2. Add these values to `apps/api/.env` (never commit them):

   | Variable               | Purpose                                                                                                                              |
   | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
   | `SEPAY_ENABLED=true`   | Enables the integration                                                                                                              |
   | `SEPAY_RESTAURANT_ID`  | UUID of the single restaurant that owns the configured webhook. For sample data use Quán B's restaurant UUID from the database/seed. |
   | `SEPAY_BANK_BIN`       | 6-digit bank BIN matching the receiving account                                                                                      |
   | `SEPAY_GATEWAY`        | Exact `gateway` value SePay sends, for example `Vietcombank`                                                                         |
   | `SEPAY_WEBHOOK_SECRET` | Secret for HMAC-SHA256 (`X-SePay-Signature` + `X-SePay-Timestamp`), at least 16 characters                                           |
   | `SEPAY_API_KEY`        | Alternative to HMAC: SePay API Key; requests send `Authorization: Apikey <key>`                                                      |

   Legacy-compatible aliases are accepted: `PAYMENT_API_KEY` for `SEPAY_API_KEY` and `SEPAY_EXPECTED_GATEWAY` for `SEPAY_GATEWAY`. Configure HTTP Basic/Authorization with either HMAC-SHA256 or API Key in SePay; if `SEPAY_WEBHOOK_SECRET` is set, HMAC is accepted, and if an API key is set, the legacy header is accepted too.

3. In SePay's webhook dashboard, create a **money in** webhook pointing to your public HTTPS API:
   - `https://<public-api-host>/webhooks/sepay` (or the legacy-compatible `/sepay/webhook`, `/payments/sepay/webhook`). If SePay leaves `code` empty because its configured code pattern is `STL` or another prefix, Seatly accepts one unique valid `SQ` code in `content`.
   - Authentication: HMAC-SHA256 with the same `SEPAY_WEBHOOK_SECRET`, or API Key with the same API key
   - JSON payload, and configure payment-code recognition with prefix `SQ` and 12 alphanumeric/hex suffix characters
   - Link the receiving bank account and confirm it supports webhooks (accounts using only static NAPAS QR do not receive SePay webhooks)
4. Local `localhost` cannot receive SePay webhooks directly. Use a public tunnel such as ngrok/cloudflared for development, or deploy the API to HTTPS.
5. Send a SePay test notification or make a small real transfer. Seatly verifies the source, stores the bank transaction, waits for every billable item to be `SERVED`, then settles once and closes the session. If money arrives earlier, the table stays busy, new orders are paused across devices, and staff are notified. Exceptions appear for the owner at `/manage/payment-reviews`.

The legacy environment shape differs from the new one: `SEPAY_BANK_ACCOUNT` corresponds to the account saved in Seatly settings, `SEPAY_BANK_CODE` must be represented by the 6-digit `SEPAY_BANK_BIN`, and `PAYMENT_API_KEY` is supported as an alias. Do not copy secrets into source files or chat.

## Screenshots

These screenshots were captured from the local app on 2026-12-26 using the seeded **Quán B - Demo** data, two guest order rounds at Bàn 3, and a cash checkout. Source files are in `.zen/shared/assets/screenshots/`. Step-by-step annotated screenshots for the demo walkthrough are embedded in `.zen/knowledge/guide-demo-walkthrough.md` and stored in `.zen/shared/assets/screenshots/guide/`.

| Screen                     | Preview                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Sign in                    | ![Sign-in page with Seatly illustration](.zen/shared/assets/screenshots/01-login.png)                                                     |
| Guest order status         | ![Two guest order rounds with item status and table support actions](.zen/shared/assets/screenshots/02-guest-orders.png)                  |
| Kitchen queue              | ![Kitchen queue with mixed item states and the busy-restaurant alert](.zen/shared/assets/screenshots/03-kitchen.png)                      |
| Orders and service         | ![Active orders grouped by table with item status filters](.zen/shared/assets/screenshots/04-orders.png)                                  |
| Checkout dialog            | ![Checkout dialog with bill lines, unserved warning, payment methods and received amount](.zen/shared/assets/screenshots/05-checkout.png) |
| Owner dashboard            | ![Owner dashboard showing revenue, sessions, reconciliation groups and top dishes](.zen/shared/assets/screenshots/06-dashboard.png)       |
| Transaction reconciliation | ![Owner reconciliation ledger with summary cards, filters and confirmed payments](.zen/shared/assets/screenshots/07-reconciliation.png)   |

## Verification

Useful scoped checks:

```bash
pnpm --filter @seatly/shared build
pnpm --filter @seatly/api lint:check
pnpm --filter @seatly/api typecheck
pnpm --filter @seatly/api test
pnpm --filter @seatly/web lint
pnpm --filter @seatly/web typecheck
pnpm --filter @seatly/web test
pnpm --filter @seatly/api test:e2e --runTestsByPath test/checkout.e2e-spec.ts --runInBand
```

E2E tests require a migrated `DATABASE_URL` and `SEED_STAFF_PASSWORD`. They create isolated fixtures and remove them afterward. See [.zen/knowledge/roadmap-implementation.md](.zen/knowledge/roadmap-implementation.md) for acceptance criteria and known evidence limits.
