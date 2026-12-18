# Seatly

<!-- ZEN:BEGIN -->

## Zen knowledge base

Read `.zen/AGENTS.md` first. All `.zen` knowledge, placement, and safety rules live there.
<!-- ZEN:END -->

## Overview

Seatly is a multi-tenant web platform for QR table ordering and real-time table service management. It is designed for family restaurants and drink shops with roughly 15–30 tables, 3–6 staff, 1–2 kitchen workers, and 30–60 minute dining turns where dishes are shared and the table pays one bill.

Each restaurant is an isolated tenant. Guests scan the QR code on their table to open or join that table's active service session, browse the menu, order in multiple rounds, follow item status, call staff, and request the bill. Staff run the service day to day: the kitchen prepares and updates items, waitstaff serve guests and settle payments, and the owner manages the restaurant and reviews reports.

## Users and roles

- **Guest** — diner at a table. Guests have no account; they view the menu, place orders in multiple rounds, follow item status, call staff, and request payment.
- **Kitchen** — prepares dishes. The kitchen receives orders, can reject items when unavailable, moves items through preparation, and marks them ready; it sees the active kitchen queue and recently completed items.
- **Employee** — serves guests. Employees manage sessions, orders, item delivery, service requests, and payment; they may update menu items and tables within their permitted scope.
- **Owner** — runs the restaurant. The owner has full control within the restaurant over the menu, tables, staff accounts, payment settings, usage limits, and reports.

## Core experience

- **QR ordering and table sessions:** each table has at most one open service session; multiple guests can join the same session and order over several rounds, with one bill for the whole table.
- **Menu and tables:** categories, dishes, flat options, prices, preparation times, and availability states; tables carry static QR codes. Dishes and tables are never hard-deleted.
- **Orders and kitchen flow:** each submitted round becomes a batch; each item keeps a snapshot of its name, price, options, and notes. Items move through controlled statuses with history, due times, queue ordering, and rush flags.
- **Guest service and payment:** guests can call staff or request the bill. Payment is cash or VietQR with manual confirmation; settling the bill closes the session, frees the table, and records the amount actually received, including underpaid and overpaid cases.
- **Restaurant management and reporting:** staff accounts and permissions, restaurant settings, usage limits, basic audit history, and revenue and operating reports.

## Scope

The MVP goal is for one restaurant to run a complete service cycle on demo data: from QR entry through ordering, kitchen preparation, service, and payment to session close and daily revenue reporting, with 2–3 isolated test restaurants.

Out of scope: multi-branch ownership, subscription billing or platform administration, payment webhooks/refunds/disputes, inventory/recipes/cost accounting, reservations, delivery, loyalty or marketing, ERP/accounting/HR, POS or kitchen printer integrations, custom domains, advanced analytics/AI, table merging, split bills, and options that change prices.

Accepted product rules and decisions live in `.zen/knowledge/domain/`; business terms are defined in `.zen/knowledge/glossary-seatly.md`.

## Repository conventions

- Do not commit, push, amend, rebase, or rewrite history unless the user explicitly asks.

### Git artifacts

Treat branch names, commit messages, and pull request titles and descriptions as permanent, reviewer-facing records written for someone who has only the repository and the diff. Never include chat or agent references, internal roadmap or priority labels (`M0`, `P0`, `P1`, phase or sprint labels), local machine details (absolute paths, machine names, local-only URLs or ports, environment dumps, credentials, tokens, local-only test data), or notes meant only for the user-agent conversation.

- Branch names use repository prefixes (`feat/`, `fix/`, `hotfix/`, `docs/`, `chore/`, `ci/`, `refactor/`) plus a short descriptive slug, and commit messages follow Conventional Commits with a short English subject and an optional Vietnamese body. Neither encodes priority labels, session IDs, or conversation context.
- Pull request titles and descriptions are written in English and state what changed, why, how it was verified, and any risks or follow-ups. Keep both factual and self-contained, without chat transcripts, internal notes, or agent-only instructions.
- Before committing or opening a PR, re-read the branch name, commit message, PR title, and PR description and remove anything that would not make sense to an outside reviewer.

### Source comments

Treat source comments as reviewer-facing records for someone who has only the repository and the diff. Write all comments in English, never Vietnamese; this applies to source comments only, while user-facing UI copy remains Vietnamese. Avoid comment spam: do not comment every line or restate trivial code, and add comments only when they explain non-obvious intent, a tradeoff, or complex logic. Never put local/internal information or notes intended only for the user-agent conversation into source-code comments.

### TypeScript style

- Prefer arrow functions over `function` declarations for standalone functions, route handlers, and callbacks; use a `function` declaration only when an arrow function cannot express the behavior, such as when dynamic `this` binding is required. Class methods and constructors stay as methods because they rely on `this`, decorators, or dependency-injection metadata.
- This arrow-function preference does not apply to React components, including Next.js page, layout, shared, and global components. Component definitions follow the convention in `apps/web/AGENTS.md`.
- Let TypeScript infer function return types instead of annotating every function. Keep an explicit return type only when inference is insufficient or the annotation carries required meaning, such as `never` for control-flow narrowing, recursive functions, or callbacks whose contextual typing depends on the return type.
