# Seatly

<!-- ZEN:BEGIN -->

## Zen knowledge base

Read `.zen/AGENTS.md` first. All project knowledge, placement, and safety rules live there.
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
