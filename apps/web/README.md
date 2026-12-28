# Seatly Web

`@seatly/web` is the web app for Seatly, built with Next.js 15 and React 19. It contains the guest QR-ordering screens and the staff workspace for orders, kitchen, tables, checkout, and reports. Guests use a table session with one or more payment groups (shown as tabs in the app), and staff manage those groups, orders, and payments.

For the product overview, local setup, sample accounts, and screenshots, see the root [README](../../README.md). For backend details, see [apps/api/README.md](../api/README.md).

## What this app includes

| Screen                 | Route                     | Who uses it     | What it does                                                                                                                                                                                     |
| ---------------------- | ------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guest entry            | `/t/[token]`              | Guest           | Opens the table session from a QR code; creates the first payment group on an empty table, or lets the guest choose an open group or create a new one.                                           |
| Guest menu             | `/guest/menu`             | Guest           | Browses the menu, chooses options and notes, and sends order rounds for the guest's payment group.                                                                                               |
| Guest order status     | `/guest/orders`           | Guest           | Follows the group's dishes, cancels dishes still waiting for the kitchen in that group, calls staff, requests the bill for the group, shows the group's payment QR code, and reports a transfer. |
| Sign in                | `/login`                  | Staff           | Email and password sign-in; each role goes to its main screen.                                                                                                                                   |
| Dashboard              | `/manage/dashboard`       | Owner           | Revenue, sessions, top dishes, and payment overview; payment counts are per paid group, and groups left without paying are counted per group.                                                    |
| Orders and service     | `/manage/orders`          | Owner, Employee | Orders grouped by table and payment group, guest requests, delivery, moving dishes or whole order rounds between open groups, bulk actions, and per-group checkout.                              |
| Kitchen                | `/manage/kitchen`         | Owner, Kitchen  | Cooking queue, ready dishes, history, alerts, and daily performance; dishes are grouped by table and payment group, and no payment data is shown.                                                |
| Tables                 | `/manage/tables`          | Owner, Employee | Tables, QR codes and printing, status, open payment group count, and moving a session with all its groups.                                                                                       |
| Dishes                 | `/manage/dishes`          | Owner, Employee | Categories, dishes, options, availability, and dish photos.                                                                                                                                      |
| Cashier shifts         | `/manage/cashier-shifts`  | Owner, Employee | Open or close a shift, review totals counted from confirmed group payments, and view shift history.                                                                                              |
| Payment reconciliation | `/manage/payment-reviews` | Owner           | Confirmed group payments, bank transactions, payment QR states, and payment issues; rows show the table and group, and search matches the group name.                                            |
| Staff accounts         | `/manage/accounts`        | Owner           | Create and edit staff, change roles, reset passwords, and activate or deactivate accounts.                                                                                                       |
| Settings               | `/manage/settings`        | Owner, Employee | Profile, appearance, receiving account, limits, and change history.                                                                                                                              |

The home path `/` sends staff to sign-in or to their role's main screen. Navigation shows only the areas allowed for the signed-in role, and protected screens check the role before loading.

## How the app is organized

The app has two kinds of server code under `src/app`: screens for guests and staff, and request handlers under `src/app/api` that pass data between the browser and the NestJS API.

```mermaid
flowchart LR
  Browser["Browser"] --> Web["Next.js web app<br/>screens + request handlers"]
  Web --> API["Seatly API"]
  Browser -.->|Live updates| API
```

The web app handles staff sign-in and guest table access securely on its server side.

### Staff and guest access

- Staff sign in with email and password. Their role (Owner, Employee, or Kitchen) decides which screens and actions are available. A valid session refreshes on its own; an expired session returns the user to the sign-in screen.
- Owner and Employee can create and rename payment groups and move individual dishes or whole order rounds between open groups at the same table. Moving a table moves the whole session with all its groups. Kitchen sees table and group names but no payment data.
- Guests need no account and never see staff screens or credentials. Scanning a table QR code on an empty table creates the session and the first payment group (named automatically or given an optional name). If the table already has an open session, the guest sees its open groups and chooses one or creates a new group; there are no group join codes.
- A guest device is tied to one payment group. Multiple devices that choose the same group share its orders and bill, while guests only see and operate on their own group. Guests can cancel dishes still waiting for the kitchen in their group.
- When a group or the table session closes, or guest access expires, the guest scans the table QR code again to choose or create a group. A group closed with payment shows its payment result instead.

### Live updates

Changes to orders, dishes, service requests, tables, payment groups, payment QR codes and payment state, and payments appear on open screens without reloading. Guest screens receive updates for their chosen group and the table session; kitchen screens receive table and group names but no payment data. The live connection retries after short network problems and stops when sign-in or guest access is no longer valid.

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
- **Sign-in keeps returning to the login screen:** check the API sign-in endpoints, browser session, and that the API is reachable.
- **Live updates stop working:** make sure the browser can reach the API and that any reverse proxy allows WebSocket connections.
- **A guest is asked to scan the QR code again:** the payment group or table session closed, or guest access expired; scan the table QR code again and choose or create a group. A group closed with payment shows its payment result instead.
- **Dish photos fail to load:** the image host must be allowed in `next.config.ts`.
