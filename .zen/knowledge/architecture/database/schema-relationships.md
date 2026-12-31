---
title: Quan hệ giữa các bảng
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Quan hệ giữa các bảng

> TL;DR: Schema có 25 bảng và 69 FK (63 đơn cột, 6 composite). Từ `D-047`, phiên chứa nhiều tab thanh toán (`bill_tabs`); `order_items`, `service_requests`, `payments`, `payment_qrs` mang `tab_id` và composite FK `(session_id, tab_id)` tới tab cùng phiên. Composite FK nằm trong migration SQL, không khai báo trực tiếp trong `schema.prisma`.

Đã đối chiếu `schema.prisma` và 6 migration ngày 2027-01-01; trạng thái deploy/migration trên Neon/staging/production giữ snapshot ngày 2026-12-27. ERD DBML/PNG đồng bộ ngày 2026-12-27.

## 1. Cách đọc

- `1 — N`: một dòng cha có nhiều dòng con; `1 — 0..N`: phía con có thể chưa có dòng nào.
- `1 — 0..1`: one-to-one, phía con có unique FK; `1 — 1`: phía con bắt buộc đúng một dòng, thường PK = FK.
- Cột quan hệ ghi `FK con → bảng cha`; `>?` trong DBML là many-to-one cho phép null.
- Toàn bộ FK dùng `ON DELETE RESTRICT`, `ON UPDATE RESTRICT`; composite FK nằm trong migration SQL.

## 2. Nhóm danh tính và tenant

| Quan hệ (FK con → cha)                                    | Cardinality | Null  | Ghi chú          |
| --------------------------------------------------------- | ----------- | ----- | ---------------- |
| `refresh_tokens.user_id → users`                          | 1 — 0..N    | Không | —                |
| `refresh_tokens.replaced_by_token_id → refresh_tokens`    | 0..1 — 0..1 | Có    | Self FK; unique  |
| `memberships.user_id → users`                             | 1 — 0..1    | Không | `user_id` unique |
| `memberships.restaurant_id → restaurants`                 | 1 — 0..N    | Không | —                |
| `restaurant_settings.restaurant_id → restaurants`         | 1 — 1       | Không | PK = FK          |
| `restaurant_limits.restaurant_id → restaurants`           | 1 — 1       | Không | PK = FK          |
| `restaurant_payment_accounts.restaurant_id → restaurants` | 1 — 1       | Không | PK = FK          |

Ràng buộc khi tạo membership:

- `memberships.user_id` unique chặn một user thuộc hai quán.
- Partial unique `memberships_one_active_owner` trên `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'` chặn hai Owner active trong một quán.
- `refresh_tokens` là bảng toàn cục, không có `restaurant_id`; token chỉ gắn với user.
- `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts` không có `id` riêng; `restaurant_id` vừa là PK vừa là FK.

## 3. Nhóm thực đơn và bàn

| Quan hệ (FK con → cha)                        | Cardinality | Null  | Ghi chú                        |
| --------------------------------------------- | ----------- | ----- | ------------------------------ |
| `dining_tables.restaurant_id → restaurants`   | 1 — 0..N    | Không | —                              |
| `menu_categories.restaurant_id → restaurants` | 1 — 0..N    | Không | —                              |
| `menu_items.restaurant_id → restaurants`      | 1 — 0..N    | Không | —                              |
| `menu_items.category_id → menu_categories`    | 1 — 0..N    | Không | Một món thuộc một danh mục     |
| `menu_options.restaurant_id → restaurants`    | 1 — 0..N    | Không | —                              |
| `menu_options.menu_item_id → menu_items`      | 1 — 0..N    | Không | Tuỳ chọn gắn trực tiếp vào món |

Lưu ý:

- `menu_items.category_id` và `menu_options.menu_item_id` là FK đơn cột, có thể trỏ chéo tenant nếu service không kiểm tra.
- `menu_options` không có bảng nhóm (`D-023`).
- `dining_tables.qr_token` unique toàn cục. **Đề xuất** (chưa chốt): đổi thành unique `(restaurant_id, qr_token)` nếu chỉ cần unique trong quán; token ngẫu nhiên toàn cục vẫn an toàn hơn.

## 4. Nhóm phiên và đơn

| Quan hệ (FK con → cha)                                        | Cardinality | Null  | Ghi chú                                                          |
| ------------------------------------------------------------- | ----------- | ----- | ---------------------------------------------------------------- |
| `sessions.restaurant_id → restaurants`                        | 1 — 0..N    | Không | —                                                                |
| `sessions.table_id → dining_tables`                           | 1 — 0..N    | Không | Tối đa một phiên `OPEN` mỗi bàn                                  |
| `sessions.opened_by_membership_id → memberships`              | 1 — 0..N    | Có    | `NULL` khi Guest mở                                              |
| `sessions.closed_by_membership_id → memberships`              | 1 — 0..N    | Có    | Staff đóng theo sự kiện đóng tab cuối                            |
| `bill_tabs.restaurant_id → restaurants`                       | 1 — 0..N    | Không | —                                                                |
| `bill_tabs.session_id → sessions`                             | 1 — 0..N    | Không | `(session_id, number)` unique                                    |
| `bill_tabs.opened_by_membership_id → memberships`             | 1 — 0..N    | Có    | `NULL` khi Guest tạo                                             |
| `bill_tabs.closed_by_membership_id → memberships`             | 1 — 0..N    | Có    | `NULL` khi nguồn `SEPAY`                                         |
| `session_table_moves.restaurant_id → restaurants`             | 1 — 0..N    | Không | —                                                                |
| `session_table_moves.session_id → sessions`                   | 1 — 0..N    | Không | —                                                                |
| `session_table_moves.from_table_id → dining_tables`           | 1 — 0..N    | Không | Bàn nguồn                                                        |
| `session_table_moves.to_table_id → dining_tables`             | 1 — 0..N    | Không | Bàn đích; CHECK khác bàn nguồn                                   |
| `session_table_moves.moved_by_membership_id → memberships`    | 1 — 0..N    | Không | —                                                                |
| `order_batches.restaurant_id → restaurants`                   | 1 — 0..N    | Không | —                                                                |
| `order_batches.session_id → sessions`                         | 1 — 0..N    | Không | —                                                                |
| `order_batches.created_by_membership_id → memberships`        | 1 — 0..N    | Có    | `NULL` = khách gửi                                               |
| `order_items.restaurant_id → restaurants`                     | 1 — 0..N    | Không | —                                                                |
| `order_items.session_id → sessions`                           | 1 — 0..N    | Không | —                                                                |
| `order_items.tab_id + (session_id, tab_id) → bill_tabs`       | 1 — 0..N    | Không | Composite FK bảo đảm tab cùng phiên                              |
| `order_item_tab_moves.restaurant_id → restaurants`            | 1 — 0..N    | Không | —                                                                |
| `order_item_tab_moves.order_item_id → order_items`            | 1 — 0..N    | Không | —                                                                |
| `order_item_tab_moves.from_tab_id → bill_tabs`                | 1 — 0..N    | Không | Tab nguồn                                                        |
| `order_item_tab_moves.to_tab_id → bill_tabs`                  | 1 — 0..N    | Không | Tab đích; CHECK khác tab nguồn                                   |
| `order_item_tab_moves.moved_by_membership_id → memberships`   | 1 — 0..N    | Không | —                                                                |
| `order_items.batch_id → order_batches`                        | 1 — 0..N    | Không | DB cho phép batch rỗng; service tạo batch cùng ít nhất một dòng  |
| `order_items.menu_item_id → menu_items`                       | 1 — 0..N    | Không | Dòng món giữ snapshot                                            |
| `order_item_options.order_item_id → order_items`              | 1 — 0..N    | Không | —                                                                |
| `order_item_options.option_id → menu_options`                 | 1 — 0..N    | Không | —                                                                |
| `order_item_status_history.restaurant_id → restaurants`       | 1 — 0..N    | Không | —                                                                |
| `order_item_status_history.order_item_id → order_items`       | 1 — 0..N    | Không | DB cho phép chưa có lịch sử; service ghi bản ghi đầu khi tạo món |
| `order_item_status_history.actor_membership_id → memberships` | 1 — 0..N    | Có    | `NULL` khi Guest                                                 |

Khi ghi phiên, batch hoặc dòng món, service phải kiểm tra:

- `sessions.table_id` cùng quán với `sessions.restaurant_id`.
- `order_items` cùng tenant; composite FK `(session_id, tab_id)` chặn tab khác phiên; các FK đơn cột khác không chặn chéo tenant.
- `order_item_tab_moves`: hai tab cùng phiên, cùng quán và `OPEN`; không chuyển món `CANCELLED`/`REJECTED` (`BR-121`).
- `order_batches.created_by_membership_id` nếu có giá trị thì membership cùng quán và `ACTIVE`.
- `order_item_options` không có `restaurant_id`; service kiểm tra `menu_options.restaurant_id` khớp `order_items.restaurant_id`.
- `session_table_moves`: `from_table_id`, `to_table_id` cùng quán với phiên.
- `order_item_status_history` là append-only; `from_status` `NULL` ở bản ghi đầu tiên.

> Ví dụ khóa ghép `(session_id, tab_id)`: phiên `S` có tab `T1`, `T2`; phiên khác có `T9`. Dòng món `(S, T1)` hợp lệ; dòng `(S, T9)` bị FK `(session_id, tab_id) → bill_tabs(session_id, id)` chặn. `CALL_STAFF` để `tab_id = NULL`; `REQUEST_BILL` bắt buộc `tab_id` và cũng qua FK này.

## 5. Nhóm dịch vụ, thanh toán và audit

| Quan hệ (FK con → cha)                                                | Cardinality | Null  | Ghi chú                                           |
| --------------------------------------------------------------------- | ----------- | ----- | ------------------------------------------------- |
| `service_requests.restaurant_id → restaurants`                        | 1 — 0..N    | Không | —                                                 |
| `service_requests.session_id → sessions`                              | 1 — 0..N    | Không | —                                                 |
| `service_requests.tab_id + (session_id, tab_id) → bill_tabs`          | 1 — 0..N    | Có    | `REQUEST_BILL` gắn tab; `CALL_STAFF` để trống     |
| `service_requests.acknowledged_by_membership_id → memberships`        | 1 — 0..N    | Có    | Người nhận yêu cầu                                |
| `service_requests.closed_by_membership_id → memberships`              | 1 — 0..N    | Có    | Người đóng yêu cầu                                |
| `payments.restaurant_id → restaurants`                                | 1 — 0..N    | Không | —                                                 |
| `payments.session_id → sessions`                                      | 1 — 0..N    | Không | Nhiều khoản cho các tab khác nhau                 |
| `payments.tab_id + (session_id, tab_id) → bill_tabs`                  | 1 — 0..1    | Không | `tab_id` unique; tối đa một khoản mỗi tab         |
| `payments.confirmed_by_membership_id → memberships`                   | 1 — 0..N    | Có    | `NULL` khi nguồn `SEPAY`                          |
| `payment_qrs.restaurant_id → restaurants`                             | 1 — 0..N    | Không | —                                                 |
| `payment_qrs.session_id → sessions`                                   | 1 — 0..N    | Không | Lưu kèm để truy vết theo phiên                    |
| `payment_qrs.tab_id + (session_id, tab_id) → bill_tabs`               | 1 — 0..N    | Không | Nhiều version; tối đa một QR còn hiệu lực mỗi tab |
| `sepay_transactions.restaurant_id → restaurants`                      | 1 — 0..N    | Không | —                                                 |
| `sepay_transactions.(restaurant_id, payment_qr_id) → payment_qrs`     | 1 — 0..N    | Có    | Composite FK; QR có thể chưa xác định             |
| `sepay_transactions.resolved_by_membership_id → memberships`          | 1 — 0..N    | Có    | Owner xử lý ngoại lệ `REVIEW`                     |
| `payments.(restaurant_id, sepay_transaction_id) → sepay_transactions` | 1 — 0..1    | Có    | Composite FK; `sepay_transaction_id` unique       |
| `cashier_shifts.restaurant_id → restaurants`                          | 1 — 0..N    | Không | —                                                 |
| `cashier_shifts.opened_by_membership_id → memberships`                | 1 — 0..N    | Không | Người mở ca                                       |
| `cashier_shifts.closed_by_membership_id → memberships`                | 1 — 0..N    | Có    | Người chốt ca                                     |
| `audit_logs.restaurant_id → restaurants`                              | 1 — 0..N    | Không | —                                                 |
| `audit_logs.actor_membership_id → memberships`                        | 1 — 0..N    | Không | Người thực hiện                                   |

Các bảng này cần kiểm tra tenant và tính nhất quán khi ghi:

- `payments.tab_id` unique enforce tối đa một khoản/tab. Composite FK `(session_id, tab_id)` bảo đảm tab cùng phiên; composite FK `(restaurant_id, sepay_transaction_id)` và unique `sepay_transaction_id` bảo đảm giao dịch SePay cùng quán và dùng tối đa một lần.
- `payment_qrs.tab_id` không unique vì có version; unique `(tab_id, version)`, `transfer_code` unique nullable và partial unique một QR còn hiệu lực mỗi tab (`invalidated_at IS NULL`). Unique `(restaurant_id, id)` làm đích composite FK từ `sepay_transactions`.
- `sepay_transactions` nối QR qua composite FK `(restaurant_id, payment_qr_id)` → `payment_qrs(restaurant_id, id)`; `provider_transaction_id` unique toàn cục; `resolved_by_membership_id` nullable.
- `cashier_shifts`: partial unique một ca `OPEN` mỗi quán; `opened_by_membership_id` bắt buộc, `closed_by_membership_id` nullable khi còn mở.
- `service_requests`: CHECK `service_requests_tab_scope_check` buộc `CALL_STAFF` có `tab_id` null và `REQUEST_BILL` có `tab_id`; partial unique `(session_id)` cho `CALL_STAFF` mở và `(tab_id)` cho `REQUEST_BILL` mở; composite FK `(session_id, tab_id)` bảo đảm tab cùng phiên.
- `audit_logs.actor_membership_id` not null nên chưa ghi được thao tác của Guest/system; **Đề xuất** (chưa chốt): thêm `actor_type` hoặc cho phép null nếu cần. `audit_logs.entity_id` là UUID không có FK đa hình; service phải kiểm tra theo `entity_type`.

## 6. Cô lập tenant

- 21 bảng nghiệp vụ có `restaurant_id` (gồm `bill_tabs`, `order_item_tab_moves`, `sepay_transactions`, `cashier_shifts`); `restaurants` là gốc tenant; `users`, `refresh_tokens` toàn cục; `order_item_options` suy ra tenant qua `order_items`.
- Phần lớn FK là đơn cột, chỉ bảo đảm dòng cha tồn tại, không bảo đảm cùng quán. Composite FK hiện có:
  - Ghép quán: `sepay_transactions` → `payment_qrs`; `payments` → `sepay_transactions`.
  - Ghép phiên: `order_items`, `service_requests`, `payments`, `payment_qrs` → `bill_tabs` qua `(session_id, tab_id)`.
- `D-025` chọn service scoping + integration test cho v1; composite FK `(restaurant_id, id)` là hướng hardening cho các quan hệ còn lại.
- Điểm dễ rò tenant: `sessions.table_id`, `session_table_moves.from_table_id`/`to_table_id`, `bill_tabs.session_id`, `order_item_tab_moves.from_tab_id`/`to_tab_id`, `menu_items.category_id`, `menu_options.menu_item_id`, `order_items.menu_item_id`, `order_batches.created_by_membership_id`, `order_item_options.option_id`, `payments.session_id`, `payment_qrs.session_id`, `service_requests.session_id`, `audit_logs.actor_membership_id`; `cashier_shifts` cần kiểm tra membership cùng quán.
- Integration test tối thiểu: quán A không đọc được dữ liệu quán B; không gắn được bàn/món/membership của B vào phiên/đơn của A; không nhận sự kiện realtime của B; không lộ dữ liệu đối soát/SePay của quán khác.

## 7. On delete và on update

- Toàn bộ FK dùng `ON DELETE RESTRICT`, `ON UPDATE RESTRICT`; phù hợp quy tắc không xoá cứng món/bàn.
- `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts` cũng `RESTRICT` khi xoá quán; quán cũng không nên bị xoá cứng.
- Không cascade delete cho `order_item_options`, `order_item_status_history`; giữ lịch sử.
- Nếu sau này cần xoá mềm, dùng trạng thái thay vì `ON DELETE CASCADE`.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
- [ERD full](../diagrams/erd-full.dbml)
