# Seatly Web

`@seatly/web` is the Next.js 15 App Router frontend for Seatly. It contains the guest QR-ordering screens, the staff workspace, and same-origin BFF route handlers that proxy requests to the Seatly API.

For the product overview, local setup, demo accounts, and screenshots, see the root [README](../../README.md). For backend details, see [apps/api/README.md](../api/README.md).

## What this app includes

| Area                     | Route                       | Access                | Purpose                                                                 |
| ------------------------ | --------------------------- | --------------------- | ----------------------------------------------------------------------- |
| Guest QR entry           | `/t/[token]`                | Guest                 | Opens or joins the table session from a static QR code.                 |
| Table link fallback      | `/tables/[number]?token=`   | Guest                 | Redirects a legacy table link to `/t/[token]`, or shows an invalid-QR message. |
| Guest menu               | `/guest/menu`               | Guest                 | Browses the menu, picks options and notes, and sends order rounds.      |
| Guest order status       | `/guest/orders`             | Guest                 | Tracks item status, calls staff, displays the payment QR, and reports a transfer. |
| Sign in                  | `/login`                    | Staff                 | Email and password sign-in with role-based landing route.              |
| Session refresh          | `/refresh-token`            | Staff                 | Rotates tokens and retries the requested route.                         |
| Dashboard                | `/manage/dashboard`         | Owner                 | Revenue, sessions, top dishes, and reconciliation groups.              |
| Orders and service       | `/manage/orders`            | Owner, Employee       | Active orders by table, service requests, delivery, and checkout.      |
| Kitchen                  | `/manage/kitchen`           | Owner, Kitchen        | Queue, ready dishes, history, alerts, and today's performance.          |
| Tables                   | `/manage/tables`            | Owner, Employee       | Tables, static QR codes and print preview, status, and table moves.    |
| Dishes                   | `/manage/dishes`            | Owner, Employee       | Categories, dishes, options, availability, and dish images.            |
| Cashier shifts           | `/manage/cashier-shifts`    | Owner, Employee       | Open or close a shift, review totals, and view shift history.          |
| Transaction reconciliation | `/manage/payment-reviews` | Owner                 | Confirmed payments, bank transactions, QR states, and payment reviews. |
| Staff accounts           | `/manage/accounts`          | Owner                 | Create, edit, reset passwords, and inactivate or reactivate staff.      |
| Settings                 | `/manage/settings`          | Owner, Employee       | Profile, appearance, payment account, limits, and audit history.       |

The root route `/` redirects to `/login` or to the signed-in role's home page: `/manage/dashboard` for `Owner`, `/manage/orders` for `Employee`, and `/manage/kitchen` for `Kitchen`. Each `/manage/*` page also checks the staff profile on the server and redirects when the role is not allowed or the session has expired.

The BFF route handlers under `src/app/api/*` cover auth, accounts, audit logs, cashier shifts, guest flows, kitchen, menu, orders, payment reviews, realtime tokens, reconciliation, reports, service requests, sessions, settings, tables, and uploads.

## Architecture

The browser only calls the Next.js app. Server components, route guards, and BFF route handlers use `NEXT_PUBLIC_API_URL` to reach the NestJS API:

```mermaid
flowchart LR
  Browser["Browser"] -->|"Same-origin requests"| Next["Next.js app<br/>Server Components + BFF /api/*"]
  Next -->|"Bearer token from HTTP-only cookies"| API["Seatly API"]
  Browser -->|"Socket.IO with realtime token"| API
```

### Staff authentication

- Sign-in and token refresh go through the BFF. Access and refresh tokens are stored in HTTP-only cookies named `accessToken` and `refreshToken`.
- Server-side guards in `src/lib/auth/guards.ts` call the API with the access token. If the access token is missing but a refresh token exists, the user is redirected to `/refresh-token`; otherwise to `/login`.
- Business BFF routes do not rotate refresh tokens themselves. When the access token is expired and a refresh token is present, the route returns `401` with the `x-seatly-auth-refresh` header; the browser client refreshes once and retries the request.
- When the API cannot be reached, BFF handlers return `503` with a JSON error message so the UI can show a recoverable state.

### Guest sessions

- The QR entry flow validates the table token, opens or joins the table's open session, and stores `guestSessionId` and `guestSessionToken` in HTTP-only cookies valid for 24 hours.
- Guest BFF routes attach `guestSessionToken` as a Bearer token when calling the API. If the session is closed or the token is invalid, the cookies are cleared and the guest is asked to scan the table QR code again.
- Guests never receive staff credentials, and each guest device shares the same table session so separate phones can order rounds onto one bill.

### Realtime updates

- `src/lib/utils/order-realtime-connection.ts` handles token fetching, Socket.IO connection lifecycle, and reconnect with backoff; `src/hooks/use-order-realtime.ts` wires it to TanStack Query cache updates.
- Staff get a realtime token from `/api/realtime/token`; guests get one from `/api/guest/realtime/token`. The browser connects directly to the API with `transports: ['websocket']` and the token in the Socket.IO `auth` payload.
- Handled event names are defined in `@seatly/shared`: `order.batch.created`, `order.item.status_changed`, `service_request.created`, `service_request.updated`, `session.closed`, `session.table_moved`, `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed`, and `payment.review.changed`.
- Reconnects use exponential backoff for transient failures; non-retryable token errors (`401`, `403`, `404`, `409`) stop the retry loop.

### Component and code conventions

- Each route under `src/app` has a `page.tsx` and a `*-view.tsx` client wrapper that owns the `'use client'` boundary and composes the screen from `_components`.
- Page-specific components and hooks stay with their route (for example `src/app/manage/orders/_components` and `src/app/manage/kitchen/hooks`). Hooks used in multiple places live in `src/hooks`; reusable helpers live in `src/lib`.
- React and Next.js components use named default-exported `function` declarations with a `<ComponentName>Props` interface. Helper functions use arrow functions.
- API wrappers live in `src/apis`, TanStack Query hooks in `src/queries`, and Zod schemas in `src/schemas`.
- `src/components/ui` is a customized port of shadcn/ui, not upstream shadcn/ui. Keep changes there consistent with the existing primitives and patterns.

## Design system

Seatly uses "The Table Order Slip" visual direction: cream paper, ink-black type, and honey-gold accents, with Geist as the typeface. Design tokens are CSS variables in `src/styles/globals.css`; `DESIGN.md` in this directory records the token layer and design rationale. Light and dark themes are handled by `next-themes`, and all semantic colors use the same variable names in both themes.

The UI uses Tailwind CSS 4, Radix UI primitives with customized shadcn/ui components, Phosphor Icons, TanStack Table, React Hook Form with Zod, Recharts, Sonner, Vaul, and cmdk. Guest screens are mobile-first and centered around a phone-sized flow; staff screens use a collapsible sidebar and dense operational views. User-facing UI copy is Vietnamese; source code and comments are English. `next.config.ts` allows remote images from UploadThing (`*.ufs.sh`, `*.ufs.io`), Unsplash, Pexels, and `api.qrserver.com`.

## Project structure

```text
apps/web/
├─ src/
│  ├─ app/
│  │  ├─ (public)/        Login, token refresh, and table QR entry routes
│  │  ├─ guest/           Guest menu and order status screens
│  │  ├─ manage/          Staff workspace, page guards, layouts, and screens
│  │  └─ api/             BFF route handlers proxying to the NestJS API
│  ├─ apis/               Client wrappers around BFF endpoints
│  ├─ components/         Shared components; ui/ holds customized shadcn/ui
│  ├─ config/             Runtime environment validation
│  ├─ constants/          Auth, guest, menu, order, and pagination constants
│  ├─ hooks/              Shared React hooks (realtime, confirm, media query)
│  ├─ lib/                Auth and guest server helpers plus shared utilities
│  ├─ providers/          Query, theme, and auth providers
│  ├─ queries/            TanStack Query queries and mutations
│  ├─ schemas/            Zod schemas for forms and API responses
│  ├─ styles/             Tailwind entry and theme variables
│  └─ types/              Shared frontend types
├─ tests/                 Node tests for realtime connection logic
├─ public/                Static assets
├─ DESIGN.md              Design system tokens and rationale
├─ next.config.ts
└─ package.json
```

## Getting started

Use the root quickstart to prepare the database, shared package, API, and web app together:

```bash
pnpm install
pnpm local:setup
pnpm local:start
```

To run only the web app, make sure `@seatly/shared` is already built and the API is running, then run:

```bash
pnpm --filter @seatly/web dev
```

The web app listens on `http://localhost:3000`.

### Environment variables

Create `apps/web/.env.local` from `apps/web/.env.example` (or use `apps/web/.env`):

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

| Variable               | Required | Purpose                                                                             |
| ---------------------- | -------- | ----------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`  | Yes      | Base URL of the NestJS API used by server components, BFF handlers, and Socket.IO.  |
| `NEXT_PUBLIC_APP_URL`  | Yes      | Public web URL used to build table QR links and print previews.                     |

Both values are validated with Zod in `src/config/environment.ts`; a missing or invalid URL stops the app with `Invalid environment configuration`. The sample `.env.example` also lists `TRUSTED_PROXY_HOPS`, which is not read by the current application code.

## Scripts

Run these from the repository root:

| Command                              | Description                                                        |
| ------------------------------------ | ------------------------------------------------------------------ |
| `pnpm --filter @seatly/web dev`      | Start the Next.js dev server on port 3000.                         |
| `pnpm --filter @seatly/web build`    | Build the production bundle.                                       |
| `pnpm --filter @seatly/web start`    | Start the production server on port 3000.                          |
| `pnpm --filter @seatly/web lint`     | Run ESLint.                                                        |
| `pnpm --filter @seatly/web typecheck`| Run `tsc --noEmit`.                                                |
| `pnpm --filter @seatly/web test`     | Run the Node test for `order-realtime-connection`.                 |

`pnpm --filter @seatly/shared build` must run before the web app if you have not run the root setup script or changed the shared package.

## Testing

- `pnpm --filter @seatly/web test` runs `tests/order-realtime-connection.test.mjs` with the Node test runner, covering reconnect, retryable versus terminal token errors, and event wiring.
- Lint, typecheck, test, and build run in the repository CI workflow from the root.
- This package has no browser E2E suite; backend flows, checkout, payments, and tenant isolation are covered by the API E2E tests.

## Troubleshooting

- **BFF responses return `503` or "Unable to reach the backend service":** confirm the API is running and `NEXT_PUBLIC_API_URL` points to it.
- **Table QR links or print previews use the wrong host:** set `NEXT_PUBLIC_APP_URL` to the public web URL.
- **Sign-in loops between `/login` and `/refresh-token`:** check the API auth endpoints, the stored auth cookies, and that the browser can reach the BFF.
- **Realtime stays disconnected:** verify the browser can reach the API WebSocket endpoint, the realtime token request succeeds, and any reverse proxy forwards WebSocket upgrades.
- **A guest is asked to scan the QR code again:** the guest session cookie expired or the table session closed; scan the table QR code to open or join a session.
- **Dish images fail to load:** the image host must match `images.remotePatterns` in `next.config.ts`.
