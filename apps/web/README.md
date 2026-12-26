# Seatly Web

`@seatly/web` is the web app for Seatly, built with Next.js 15 and React 19. It contains the guest QR-ordering screens and the staff workspace for orders, kitchen, tables, checkout, and reports.

For the product overview, local setup, demo accounts, and screenshots, see the root [README](../../README.md). For backend details, see [apps/api/README.md](../api/README.md).

## What this app includes

| Screen                 | Route                     | Who uses it     | What it does                                                                               |
| ---------------------- | ------------------------- | --------------- | ------------------------------------------------------------------------------------------ |
| Guest entry            | `/t/[token]`              | Guest           | Opens or joins the table visit from a static QR code.                                      |
| Guest menu             | `/guest/menu`             | Guest           | Browses the menu, chooses options and notes, and sends order rounds.                       |
| Guest order status     | `/guest/orders`           | Guest           | Follows dish progress, calls staff, shows the payment QR, and reports a transfer.          |
| Sign in                | `/login`                  | Staff           | Email and password sign-in; each role goes to its main screen.                             |
| Dashboard              | `/manage/dashboard`       | Owner           | Revenue, visits, top dishes, and payment overview.                                         |
| Orders and service     | `/manage/orders`          | Owner, Employee | Active orders by table, guest requests, delivery, and checkout.                            |
| Kitchen                | `/manage/kitchen`         | Owner, Kitchen  | Cooking queue, ready dishes, history, alerts, and daily performance.                       |
| Tables                 | `/manage/tables`          | Owner, Employee | Tables, QR codes and printing, status, and moving a visit.                                 |
| Dishes                 | `/manage/dishes`          | Owner, Employee | Categories, dishes, options, availability, and dish photos.                                |
| Cashier shifts         | `/manage/cashier-shifts`  | Owner, Employee | Open or close a shift, review totals, and view shift history.                              |
| Payment reconciliation | `/manage/payment-reviews` | Owner           | Confirmed payments, bank transactions, payment QR states, and exceptions.                  |
| Staff accounts         | `/manage/accounts`        | Owner           | Create and edit staff, change roles, reset passwords, and activate or deactivate accounts. |
| Settings               | `/manage/settings`        | Owner, Employee | Profile, appearance, receiving account, limits, and change history.                        |

The home path `/` sends staff to sign-in or to their role's main screen. Navigation shows only the areas allowed for the signed-in role, and protected screens check the role before loading.

## How the app is organized

The app has two kinds of server code under `src/app`: screens for guests and staff, and request handlers under `src/app/api` that pass data between the browser and the NestJS API.

```mermaid
flowchart LR
  Browser["Browser"] --> Web["Next.js web app<br/>screens + request handlers"]
  Web --> API["Seatly API"]
  Browser -.->|Live updates| API
```

Sign-in details for staff and table access for guests stay in protected cookies managed by the web app, so the browser does not store access tokens itself.

### Staff and guest access

- Staff sign in with email and password. Their role (Owner, Employee, or Kitchen) decides which screens and actions are available. A valid session refreshes on its own; an expired session returns the user to the sign-in screen.
- Guests need no account. Scanning a table QR code opens or joins that table's current visit. If the visit has closed or access has expired, the app asks them to scan the QR code again.
- Guest devices share one table visit, so separate phones can order onto the same bill. Guests never see staff screens or credentials.
- Staff and guests only receive updates for their own restaurant or table visit.

### Live updates

Changes to orders, dishes, service requests, tables, and payments appear on open screens without reloading. The live connection retries after short network problems and stops when sign-in or table access is no longer valid.

### Code layout

- Each screen keeps its page entry, interactive view, and local components together in its folder under `src/app`.
- Shared UI components live in `src/components`; the base building blocks are in `src/components/ui`.
- API call functions live in `src/apis`, data queries in `src/queries`, validation rules in `src/schemas`, shared hooks in `src/hooks`, and helpers in `src/lib`.
- User-facing text is Vietnamese; source code and comments are English.

## Design system

Seatly uses "The Table Order Slip" look: warm cream background, dark ink text, honey-gold accents, and the Geist typeface. Light and dark themes are both supported. Guest screens are designed for phones; staff screens use a collapsible sidebar and compact working panels.

Design tokens and guidance live in `DESIGN.md` and `src/styles/globals.css`. The interface uses Tailwind CSS 4, Phosphor icons, and a customized set of shadcn/ui components. External images are only loaded from hosts allowed in `next.config.ts`.

## Project structure

```text
apps/web/
├─ src/
│  ├─ app/          Guest screens, staff workspace, and request handlers
│  ├─ apis/         Functions that call the app's request handlers
│  ├─ components/   Shared UI; ui/ holds the base shadcn/ui components
│  ├─ config/       Environment checks
│  ├─ constants/    Shared labels and settings used by screens
│  ├─ hooks/        Shared React hooks
│  ├─ lib/          Staff and guest access helpers, plus utilities
│  ├─ providers/    App-wide providers for data, theme, and signed-in user
│  ├─ queries/      Data fetching and updates
│  ├─ schemas/      Form and response validation
│  ├─ styles/       Tailwind entry and theme variables
│  └─ types/        Shared frontend types
├─ tests/           Live-update connection tests
├─ public/          Static assets
├─ DESIGN.md        Design tokens and rationale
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

To run only the web app, make sure the shared package is built and the API is running, then run:

```bash
pnpm --filter @seatly/web dev
```

The web app listens on `http://localhost:3000`.

### Environment variables

Copy `apps/web/.env.example` to `apps/web/.env.local` (or use `apps/web/.env`):

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

| Variable              | Required | Purpose                                                                        |
| --------------------- | -------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL` | Yes      | Address of the Seatly API used for server requests and live updates.           |
| `NEXT_PUBLIC_APP_URL` | Yes      | Public address of the web app used to build table QR links and print previews. |

Both values are checked when the app starts; a missing or invalid address shows `Invalid environment configuration`. The sample `.env.example` also lists `TRUSTED_PROXY_HOPS`, which current code does not read.

## Scripts

Run these from the repository root:

| Command                               | Description                                |
| ------------------------------------- | ------------------------------------------ |
| `pnpm --filter @seatly/web dev`       | Start the development server on port 3000. |
| `pnpm --filter @seatly/web build`     | Build the production app.                  |
| `pnpm --filter @seatly/web start`     | Run the production server on port 3000.    |
| `pnpm --filter @seatly/web lint`      | Run ESLint.                                |
| `pnpm --filter @seatly/web typecheck` | Check TypeScript types.                    |
| `pnpm --filter @seatly/web test`      | Run the live-update connection tests.      |

If you have not run the root setup or have changed the shared package, build it first with `pnpm --filter @seatly/shared build`.

## Testing

`pnpm --filter @seatly/web test` runs the live-update connection tests in `tests/order-realtime-connection.test.mjs`, covering reconnects, retry behavior, and event handling. Lint, type checks, tests, and build also run from the root and in GitHub Actions.

There are no browser end-to-end tests in this app; the API end-to-end tests cover full restaurant flows.

## Troubleshooting

- **The app says it cannot reach the backend:** make sure the API is running and `NEXT_PUBLIC_API_URL` points to it.
- **Table QR links or print previews use the wrong address:** set `NEXT_PUBLIC_APP_URL` to the public web address.
- **Sign-in keeps returning to the login screen:** check the API sign-in endpoints, browser cookies, and that the API is reachable.
- **Live updates stop working:** make sure the browser can reach the API and that any reverse proxy allows WebSocket connections.
- **A guest is asked to scan the QR code again:** the table visit ended or access expired; scan the table QR code again.
- **Dish photos fail to load:** the image host must be allowed in `next.config.ts`.
