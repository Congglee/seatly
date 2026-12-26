---
title: Quan hệ giữa các bảng
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Quan hệ giữa các bảng

> TL;DR: Schema Prisma và ERD hiện tại có 52 quan hệ/FK (gồm các FK bổ sung qua migration SePay/cashier shifts), chủ yếu là many-to-one về `restaurants`, `sessions`, `order_items`, `menu_items` và `sepay_transactions`. Có các quan hệ one-to-one (gồm self FK thay refresh token, payment/session, sepay transaction/payment) và nhiều FK cho phép null. Phần lớn FK là đơn cột; đã có composite FK ghép quán cho `sepay_transactions` → `payment_qrs` và `payments` → `sepay_transactions`. Cập nhật 2026-12-26: tài liệu và ERD đã đồng bộ theo `apps/api/prisma/schema.prisma` và migration SQL.

## 1. Cách đọc

- `1 — N`: một dòng cha có nhiều dòng con.
- `1 — 0..1`: quan hệ one-to-one, phía con có unique FK.
- `1 — 0..N`: phía con có thể chưa có dòng nào.
- `1 — 1`: phía con bắt buộc có đúng một dòng; thường dùng PK = FK.
- `>?` trong DBML là many-to-one cho phép null.
- On delete/update: brief rev2 chọn `RESTRICT`; đã materialize trong Prisma/migration với `onDelete: Restrict`, `onUpdate: Restrict`.

## 2. Nhóm danh tính và tenant

| Quan hệ                                       | Cardinality | FK                                          | Null  | Ghi chú                                   |
| --------------------------------------------- | ----------- | ------------------------------------------- | ----- | ----------------------------------------- |
| `users` — `refresh_tokens`                    | 1 — 0..N    | `refresh_tokens.user_id`                    | Không | Một user có nhiều refresh token           |
| `refresh_tokens` — `refresh_tokens`           | 0..1 — 0..1 | `refresh_tokens.replaced_by_token_id`       | Có    | Token mới thay token cũ (self FK; unique) |
| `users` — `memberships`                       | 1 — 0..1    | `memberships.user_id`                       | Không | `user_id` unique; một user một quán       |
| `restaurants` — `memberships`                 | 1 — 0..N    | `memberships.restaurant_id`                 | Không | Nhân viên của quán                        |
| `restaurants` — `restaurant_settings`         | 1 — 1       | `restaurant_settings.restaurant_id`         | Không | PK = FK                                   |
| `restaurants` — `restaurant_limits`           | 1 — 1       | `restaurant_limits.restaurant_id`           | Không | PK = FK                                   |
| `restaurants` — `restaurant_payment_accounts` | 1 — 1       | `restaurant_payment_accounts.restaurant_id` | Không | PK = FK                                   |

Service phải kiểm tra các điểm sau khi tạo membership:

- `memberships.user_id` unique chặn một user thuộc hai quán; "một Owner một quán" đã enforce bằng partial unique `memberships_one_active_owner` trên `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`.
- `refresh_tokens` là bảng toàn cục, không có `restaurant_id`; token chỉ gắn với user.
- `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts` không có `id` riêng; `restaurant_id` vừa là PK vừa là FK.

## 3. Nhóm thực đơn và bàn

| Quan hệ                           | Cardinality | FK                              | Null  | Ghi chú                        |
| --------------------------------- | ----------- | ------------------------------- | ----- | ------------------------------ |
| `restaurants` — `dining_tables`   | 1 — 0..N    | `dining_tables.restaurant_id`   | Không | Bàn của quán                   |
| `restaurants` — `menu_categories` | 1 — 0..N    | `menu_categories.restaurant_id` | Không | Danh mục của quán              |
| `restaurants` — `menu_items`      | 1 — 0..N    | `menu_items.restaurant_id`      | Không | Món của quán                   |
| `menu_categories` — `menu_items`  | 1 — 0..N    | `menu_items.category_id`        | Không | Một món thuộc một danh mục     |
| `restaurants` — `menu_options`    | 1 — 0..N    | `menu_options.restaurant_id`    | Không | Tuỳ chọn của quán              |
| `menu_items` — `menu_options`     | 1 — 0..N    | `menu_options.menu_item_id`     | Không | Tuỳ chọn gắn trực tiếp vào món |

Các FK dưới đây có thể trỏ chéo tenant nếu service không kiểm tra:

- `menu_items.category_id` và `menu_options.menu_item_id` có thể trỏ sang quán khác nếu service không kiểm tra; FK đơn cột không chặn chéo tenant.
- `menu_options` không có bảng nhóm; đây là quyết định D-023.
- `dining_tables.qr_token` unique toàn cục; nếu token chỉ cần unique trong quán, có thể đổi thành unique `(restaurant_id, qr_token)`, nhưng token ngẫu nhiên toàn cục vẫn an toàn hơn.

## 4. Nhóm phiên và đơn

| Quan hệ                                                         | Cardinality | FK                                              | Null  | Ghi chú                                                               |
| --------------------------------------------------------------- | ----------- | ----------------------------------------------- | ----- | --------------------------------------------------------------------- |
| `restaurants` — `sessions`                                      | 1 — 0..N    | `sessions.restaurant_id`                        | Không | Phiên của quán                                                        |
| `dining_tables` — `sessions`                                    | 1 — 0..N    | `sessions.table_id`                             | Không | Một bàn có nhiều phiên theo thời gian; tối đa một phiên `OPEN`        |
| `memberships` — `sessions.opened_by_membership_id`              | 1 — 0..N    | `sessions.opened_by_membership_id`              | Có    | Staff mở phiên (`NULL` khi Guest mở)                                  |
| `memberships` — `sessions.closed_by_membership_id`              | 1 — 0..N    | `sessions.closed_by_membership_id`              | Có    | Staff đóng phiên                                                      |
| `restaurants` — `session_table_moves`                           | 1 — 0..N    | `session_table_moves.restaurant_id`             | Không | Log chuyển bàn                                                        |
| `sessions` — `session_table_moves`                              | 1 — 0..N    | `session_table_moves.session_id`                | Không | Lịch sử chuyển bàn của phiên                                          |
| `dining_tables` — `session_table_moves.from_table_id`           | 1 — 0..N    | `session_table_moves.from_table_id`             | Không | Bàn nguồn                                                             |
| `dining_tables` — `session_table_moves.to_table_id`             | 1 — 0..N    | `session_table_moves.to_table_id`               | Không | Bàn đích                                                              |
| `memberships` — `session_table_moves.moved_by_membership_id`    | 1 — 0..N    | `session_table_moves.moved_by_membership_id`    | Không | Người thực hiện chuyển bàn                                            |
| `restaurants` — `order_batches`                                 | 1 — 0..N    | `order_batches.restaurant_id`                   | Không | Batch của quán                                                        |
| `sessions` — `order_batches`                                    | 1 — 0..N    | `order_batches.session_id`                      | Không | Batch trong phiên                                                     |
| `memberships` — `order_batches`                                 | 1 — 0..N    | `order_batches.created_by_membership_id`        | Có    | NULL = khách gửi; có giá trị = Employee tạo hộ                        |
| `restaurants` — `order_items`                                   | 1 — 0..N    | `order_items.restaurant_id`                     | Không | Món trong quán                                                        |
| `sessions` — `order_items`                                      | 1 — 0..N    | `order_items.session_id`                        | Không | Món trong phiên                                                       |
| `order_batches` — `order_items`                                 | 1 — 0..N    | `order_items.batch_id`                          | Không | DB cho phép batch rỗng; service phải tạo batch cùng ít nhất một dòng  |
| `menu_items` — `order_items`                                    | 1 — 0..N    | `order_items.menu_item_id`                      | Không | Món gốc; dòng món giữ snapshot                                        |
| `order_items` — `order_item_options`                            | 1 — 0..N    | `order_item_options.order_item_id`              | Không | Tuỳ chọn snapshot                                                     |
| `menu_options` — `order_item_options`                           | 1 — 0..N    | `order_item_options.option_id`                  | Không | Tuỳ chọn gốc                                                          |
| `restaurants` — `order_item_status_history`                     | 1 — 0..N    | `order_item_status_history.restaurant_id`       | Không | Lịch sử trạng thái theo quán                                          |
| `order_items` — `order_item_status_history`                     | 1 — 0..N    | `order_item_status_history.order_item_id`       | Không | DB cho phép chưa có lịch sử; service ghi bản ghi đầu tiên khi tạo món |
| `memberships` — `order_item_status_history.actor_membership_id` | 1 — 0..N    | `order_item_status_history.actor_membership_id` | Có    | Người chuyển trạng thái (`NULL` khi Guest)                            |

Khi ghi phiên, batch hoặc dòng món, service phải kiểm tra:

- `sessions.table_id` có thể trỏ sang bàn của quán khác; service phải kiểm tra `dining_tables.restaurant_id = sessions.restaurant_id`.
- `order_items.menu_item_id`, `order_items.session_id`, `order_items.batch_id` phải cùng tenant; FK đơn cột không chặn.
- `order_batches.created_by_membership_id` nullable; nếu có giá trị, membership phải thuộc cùng quán và còn `ACTIVE`.
- `order_item_options` không có `restaurant_id`; tenant suy ra qua `order_items`. Khi ghi, service phải kiểm tra `menu_options.restaurant_id` khớp với `order_items.restaurant_id`.
- `session_table_moves.from_table_id` và `to_table_id` phải cùng quán với `session_id`; cả hai là FK tới `dining_tables`.
- `order_item_status_history` là append-only; `from_status` null cho bản ghi đầu tiên.

## 5. Nhóm dịch vụ, thanh toán và audit

| Quan hệ                                                          | Cardinality | FK                                               | Null  | Ghi chú                                                                         |
| ---------------------------------------------------------------- | ----------- | ------------------------------------------------ | ----- | ------------------------------------------------------------------------------- |
| `restaurants` — `service_requests`                               | 1 — 0..N    | `service_requests.restaurant_id`                 | Không | Yêu cầu của quán                                                                |
| `sessions` — `service_requests`                                  | 1 — 0..N    | `service_requests.session_id`                    | Không | Yêu cầu trong phiên                                                             |
| `memberships` — `service_requests.acknowledged_by_membership_id` | 1 — 0..N    | `service_requests.acknowledged_by_membership_id` | Có    | Người nhận yêu cầu                                                              |
| `memberships` — `service_requests.closed_by_membership_id`       | 1 — 0..N    | `service_requests.closed_by_membership_id`       | Có    | Người đóng yêu cầu (staff hoặc khi đóng phiên)                                  |
| `restaurants` — `payments`                                       | 1 — 0..N    | `payments.restaurant_id`                         | Không | Thanh toán của quán                                                             |
| `sessions` — `payments`                                          | 1 — 0..1    | `payments.session_id`                            | Không | `session_id` unique; một khoản mỗi phiên                                        |
| `memberships` — `payments.confirmed_by_membership_id`            | 1 — 0..N    | `payments.confirmed_by_membership_id`            | Có    | Người xác nhận thủ công; null khi nguồn `SEPAY`                                 |
| `restaurants` — `payment_qrs`                                    | 1 — 0..N    | `payment_qrs.restaurant_id`                      | Không | QR của quán                                                                     |
| `sessions` — `payment_qrs`                                       | 1 — 0..N    | `payment_qrs.session_id`                         | Không | Nhiều version QR trong phiên                                                    |
| `restaurants` — `sepay_transactions`                             | 1 — 0..N    | `sepay_transactions.restaurant_id`               | Không | Giao dịch ngân hàng của quán                                                    |
| `payment_qrs` — `sepay_transactions`                             | 1 — 0..N    | `(restaurant_id, payment_qr_id)`                 | Có    | Composite FK ghép quán; QR có thể chưa xác định                                 |
| `memberships` — `sepay_transactions.resolved_by_membership_id`   | 1 — 0..N    | `sepay_transactions.resolved_by_membership_id`   | Có    | Owner xử lý ngoại lệ (`REVIEW`)                                                 |
| `sepay_transactions` — `payments`                                | 1 — 0..1    | `(restaurant_id, sepay_transaction_id)`          | Có    | Composite FK; unique `sepay_transaction_id`; tối đa một khoản thu cho giao dịch |
| `restaurants` — `cashier_shifts`                                 | 1 — 0..N    | `cashier_shifts.restaurant_id`                   | Không | Ca thu ngân của quán                                                            |
| `memberships` — `cashier_shifts.opened_by_membership_id`         | 1 — 0..N    | `cashier_shifts.opened_by_membership_id`         | Không | Người mở ca                                                                     |
| `memberships` — `cashier_shifts.closed_by_membership_id`         | 1 — 0..N    | `cashier_shifts.closed_by_membership_id`         | Có    | Người chốt ca                                                                   |
| `restaurants` — `audit_logs`                                     | 1 — 0..N    | `audit_logs.restaurant_id`                       | Không | Audit của quán                                                                  |
| `memberships` — `audit_logs`                                     | 1 — 0..N    | `audit_logs.actor_membership_id`                 | Không | Người thực hiện                                                                 |

Các bảng này cần kiểm tra tenant và tính nhất quán khi ghi:

- `payments.session_id` unique enforce một khoản/phiên; `payments.restaurant_id` phải khớp `sessions.restaurant_id`. `payments.sepay_transaction_id` unique và composite FK `(restaurant_id, sepay_transaction_id)` đảm bảo giao dịch cùng quán.
- `payment_qrs.session_id` không unique vì có version; đã có unique `(session_id, version)`, unique `transfer_code` và partial unique QR còn hiệu lực (`invalidated_at IS NULL`). `(restaurant_id, id)` unique làm đích composite FK từ `sepay_transactions`.
- `sepay_transactions` liên kết QR qua composite FK `(restaurant_id, payment_qr_id)` → `payment_qrs(restaurant_id, id)`; `provider_transaction_id` unique toàn cục; `resolved_by_membership_id` nullable.
- `cashier_shifts` có partial unique một ca `OPEN` mỗi quán; `opened_by_membership_id` bắt buộc, `closed_by_membership_id` nullable khi còn mở.
- `service_requests.session_id` phải cùng quán; partial unique mở theo `(session_id, type)`.
- `audit_logs.actor_membership_id` not null; không ghi được thao tác của Guest/system. Nếu cần, thêm `actor_type` hoặc cho phép null.
- `audit_logs.entity_id` là UUID nhưng không có FK đa hình; không thể enforce referential integrity cho mọi `entity_type`. Service phải kiểm tra.

## 6. Cô lập tenant

- 19 bảng nghiệp vụ có `restaurant_id` (gồm `sepay_transactions`, `cashier_shifts`); `restaurants` là gốc tenant, `users` và `refresh_tokens` là bảng toàn cục; `order_item_options` suy ra tenant qua `order_items`.
- Phần lớn FK là đơn cột; một FK đơn cột chỉ bảo đảm dòng cha tồn tại, không bảo đảm dòng cha thuộc cùng quán. Đã có composite FK ghép quán cho `sepay_transactions` → `payment_qrs` và `payments` → `sepay_transactions`.
- D-025 chọn service scoping + integration test cho v1; composite FK `(restaurant_id, id)` tiếp tục là hướng hardening cho các quan hệ còn lại.
- Các điểm dễ rò tenant: `sessions.table_id`, `session_table_moves.from_table_id`/`to_table_id`, `menu_items.category_id`, `menu_options.menu_item_id`, `order_items.menu_item_id`, `order_batches.created_by_membership_id`, `order_item_options.option_id`, `payments.session_id`, `payment_qrs.session_id`, `service_requests.session_id`, `audit_logs.actor_membership_id`; `cashier_shifts` cần kiểm tra membership cùng quán.
- Integration test tối thiểu: quán A không đọc được dữ liệu quán B; không gắn được bàn/món/membership của B vào phiên/đơn của A; không nhận sự kiện realtime của B; không lộ dữ liệu đối soát/SePay của quán khác.

## 7. On delete và on update

- Brief rev2 chọn `RESTRICT`; đã materialize trong migration và phù hợp với quy tắc không xoá cứng món/bàn.
- `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts` dùng `RESTRICT` khi xoá quán; nhưng quán cũng không nên bị xoá cứng.
- `order_item_options` và `order_item_status_history` không nên cascade delete; giữ lịch sử.
- Nếu sau này cần xoá mềm, dùng trạng thái thay vì `ON DELETE CASCADE`.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
- [ERD full](../diagrams/erd-full.dbml)
