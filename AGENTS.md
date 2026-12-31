# Seatly

<!-- ZEN:BEGIN -->

## Zen knowledge base

Read `.zen/AGENTS.md` first. All `.zen` knowledge, placement, and safety rules live there.
<!-- ZEN:END -->

## Overview

Seatly is a web app for QR ordering and real-time table service at one family restaurant with one owner and one location. The reference scenario assumes 15–30 tables, 3–6 servers, 1–2 kitchen workers, and 30–60 minute visits. Diners share dishes and pay per bill tab; a table session can hold multiple tabs.

Keep `Restaurant`, `Membership`, `restaurantId`, and restaurant-scoped access checks. Additional seeded restaurants support isolation tests. Derive staff access from authenticated membership and guest access from the table session. The single-location scope does not relax data isolation or role checks.

## Users and roles

- **Guest** — diner at a table. Guests have no account; they view the menu, place orders in multiple rounds, follow item status, call staff, and request payment.
- **Kitchen** — prepares dishes. The kitchen receives orders, can reject items when unavailable, moves items through preparation, and marks them ready; it sees the active kitchen queue and recently completed items.
- **Employee** — serves guests. Employees manage sessions, tabs, orders, item delivery, service requests, and tab payments; they may update menu items and tables within their permitted scope.
- **Owner** — can perform kitchen and service tasks, manage the menu and tables, configure the receiving account, and review reports, audit history, and read-only limits. Owners manage staff accounts at `/manage/accounts`: create `Employee`/`Kitchen` accounts, edit profile and role, reset passwords, and deactivate or reactivate accounts. Changes persist to `Membership` records with `maxStaff` limits, `MEMBERSHIP` audit entries, and refresh-token revocation when access changes.

## Core experience

- **QR ordering and table sessions:** each table has at most one open service session; multiple guests can join the same session and order over several rounds. A session holds bill tabs (`bill_tabs`) so separate groups can each have their own bill; guests choose or create a tab when scanning the table QR. Each item belongs to one tab, and staff can move items or a whole batch between open tabs in the same session.
- **Menu and tables:** categories, dishes, flat options, prices, preparation times, and availability states; tables carry static QR codes. Dishes and tables are never hard-deleted.
- **Orders and kitchen flow:** each round creates an `OrderBatch`. Each item retains its submitted name, price, options, and notes. Track its status history and due time. The kitchen marks a dish `READY`; a server marks it `SERVED` after delivery.
- **Current checkout:** exclude `CANCELLED` and `REJECTED` items from the tab bill. Only `Owner` and `Employee` can manually confirm cash or VietQR for a tab after checking the amount received. A guest's transfer report alone never settles the tab.
- **Reporting:** each tab has at most one confirmed payment. Confirming payment or recording abandonment closes the tab; the session closes and frees the table only when all tabs are closed, with session `closeReason` `PAYMENT_CONFIRMED` if at least one tab was paid and `ABANDONED_UNPAID` otherwise. Revenue records the amount received on the confirmation date in `Asia/Ho_Chi_Minh`; shortfalls (`UNDERPAID`) and overpayments (`OVERPAID`) require a reason. Report `ABANDONED_UNPAID` tabs separately without revenue.

## Scope

Demonstrate one restaurant's full service cycle on sample data, from the first QR scan through multiple rounds, kitchen preparation, delivery, checkout, and daily revenue reconciliation. Use preconfigured staff accounts.

**SePay reconciliation (implemented, disabled by default):** SePay webhooks for automatic VietQR reconciliation (`D-037` through `D-041`, `UC-09`) are implemented behind `SEPAY_ENABLED`. Require a verified incoming transaction matching the receiving account, active tab QR version, current tab bill, amount, and open tab and session. Only auto-close the tab when every billable item on that tab is `SERVED`. If funds match before delivery is complete, retain the transaction, keep the tab and session open, pause new orders on that tab across all its devices, and notify staff; other tabs in the same session can still order. Guests can still track dishes and call staff. A guest report alone must never pause ordering.

Webhook authentication supports HMAC-SHA256 (`X-SePay-Signature` and `X-SePay-Timestamp`) and, for SePay API Key configurations including legacy setups, `Authorization: Apikey ...` via `SEPAY_API_KEY` or `PAYMENT_API_KEY`. Accept `POST /webhooks/sepay`, `POST /sepay/webhook`, and the legacy deployment path `POST /payments/sepay/webhook`. When `code` is empty or not a valid `SQ` code, fall back to a single valid `SQ` code found in `content`. If `code` is a valid `SQ` code, require it to match the single `SQ` code in `content`; otherwise flag `CODE_MISMATCH`. Configure one restaurant per deployment with `SEPAY_RESTAURANT_ID`, `SEPAY_GATEWAY` (or `SEPAY_EXPECTED_GATEWAY`), `SEPAY_BANK_BIN`, and a webhook secret/API key. The receiving bank account remains in the restaurant payment-account settings and must match the configured BIN and gateway.

On the final delivery for a tab, automatically recheck the match and settle that tab once if still valid; the session closes only when its last tab closes. Only the restaurant's `Owner` may list and resolve payment exceptions, with a reason. `Employee` sees a table warning and retains ordinary manual checkout rights. Prevent double collection. Do not claim live SePay/Test mode delivery until it is verified against a real webhook source.

Implemented beyond basic service: cashier shift close-out (`/manage/cashier-shifts`, one open shift per restaurant with counted-cash variance, pending-SePay and overdue warnings, and multi-day breakdown), full-session table transfer (`PATCH /sessions/:id/table`), and kitchen coordination (identical-item grouping, busy banner at 20 unfinished portions or a 15-minute wait, daily kitchen stats). Remaining follow-ups: cash movements during a shift, moving a single tab to another table, group codes, ordering on behalf of diners (no staff order write path; `createdByMembershipId` stays null and `isRushed` stays false), rush-flag setting, ETAs, and configurable kitchen thresholds. Check the feature catalog before treating them as delivered.

Out of scope: public restaurant registration, platform administration, subscriptions, internal wallets, multiple branches, refunds, disputes, inventory, recipes, cost accounting, reservations, delivery, loyalty or marketing, ERP/accounting/HR, POS or kitchen printer integrations, custom domains, advanced analytics/AI, table merging, merging bills across tables, splitting one dish among diners, and options that change prices.

## Repository conventions

- Do not commit, push, amend, rebase, or rewrite history unless the user explicitly asks.

### Git artifacts

Treat branch names, commit messages, and pull request titles and descriptions as permanent, reviewer-facing records written for someone who has only the repository and the diff. Never include chat or agent references, internal roadmap or priority labels (`M0`, `P0`, `P1`, phase or sprint labels), local machine details (absolute paths, machine names, local-only URLs or ports, environment dumps, credentials, tokens, local-only test data), or notes meant only for the user-agent conversation.

- Branch names use repository prefixes (`feat/`, `fix/`, `hotfix/`, `docs/`, `chore/`, `ci/`, `refactor/`) plus a short descriptive slug, and commit messages follow Conventional Commits and are written entirely in English (subject and body). Neither encodes priority labels, session IDs, or conversation context.
- Pull request titles and descriptions are written in English and state what changed, why, how it was verified, and any risks or follow-ups. Keep both factual and self-contained, without chat transcripts, internal notes, or agent-only instructions.
- Before committing or opening a PR, re-read the branch name, commit message, PR title, and PR description and remove anything that would not make sense to an outside reviewer.

### Source comments

Treat source comments as reviewer-facing records for someone who has only the repository and the diff. Write all comments in English, never Vietnamese; this applies to source comments only, while user-facing UI copy remains Vietnamese. Avoid comment spam: do not comment every line or restate trivial code, and add comments only when they explain non-obvious intent, a tradeoff, or complex logic. Never put local/internal information or notes intended only for the user-agent conversation into source-code comments.

### TypeScript style

- Prefer arrow functions over `function` declarations for standalone functions, route handlers, and callbacks; use a `function` declaration only when an arrow function cannot express the behavior, such as when dynamic `this` binding is required. Class methods and constructors stay as methods because they rely on `this`, decorators, or dependency-injection metadata.
- This arrow-function preference does not apply to React components, including Next.js page, layout, shared, and global components. Component definitions follow the convention in `apps/web/AGENTS.md`.
- Let TypeScript infer function return types instead of annotating every function. Keep an explicit return type only when inference is insufficient or the annotation carries required meaning, such as `never` for control-flow narrowing, recursive functions, or callbacks whose contextual typing depends on the return type.
