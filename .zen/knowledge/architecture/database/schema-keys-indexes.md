---
title: Khóa và index schema
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Khóa và index schema

> TL;DR: Schema Prisma có 25 bảng, 18 enum; PK, unique, FK và index thường nằm trong `schema.prisma`, còn partial unique, partial index và CHECK nằm trong migration SQL. Tài liệu này gom PK, unique và index; CHECK nằm ở `schema-constraints.md`.

Đã đối chiếu `schema.prisma` và 6 migration ngày 2027-01-01. Trạng thái vận hành bên ngoài (migration trên Neon/staging/production, benchmark) giữ snapshot ngày 2026-12-27, chưa kiểm chứng lại.

## 1. Trạng thái nguồn

- `apps/api/prisma/schema.prisma` có PK, unique, FK, index thường và default; `prisma validate` pass.
- Partial unique, partial index và CHECK nằm trong `20261216000000_init`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts` và `20261227000000_add_bill_tabs`. Hai migration `20261220000000_add_payment_qr_transfer_reported_at` và `20261221020000_add_user_avatar` chỉ thêm cột.
- `erd-full.dbml` đồng bộ ngày 27/12/2026 theo schema 25 bảng (gồm `bill_tabs`, `order_item_tab_moves`); DBML chỉ ghi PK/FK/unique cơ bản, không ghi partial index/CHECK.
- Snapshot 2026-12-27: migration bill tabs đã apply trên Neon `seatly_db`; các migration trước đã apply theo tài liệu triển khai. Composite FK và partial index nằm trong migration SQL, không khai báo trong `schema.prisma`.

## 2. Khóa chính

Ba bảng one-to-one `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts` dùng `restaurant_id` làm PK; các bảng còn lại dùng `id` uuid default `gen_random_uuid()`.

## 3. Unique trong Prisma schema/migration

| Bảng                 | Cột                             | Ghi chú                                                      |
| -------------------- | ------------------------------- | ------------------------------------------------------------ |
| `users`              | `email`                         | Unique toàn cục                                              |
| `refresh_tokens`     | `token_hash`                    | Unique; hash SHA-256                                         |
| `refresh_tokens`     | `replaced_by_token_id`          | Unique nullable; self FK                                     |
| `memberships`        | `user_id`                       | Một user một quán                                            |
| `dining_tables`      | `qr_token`                      | Unique toàn cục                                              |
| `bill_tabs`          | `payment_reference`             | Unique; format `^SL[0-9A-F]{12}$` (14 ký tự), CHECK dài 6–20 |
| `bill_tabs`          | `(session_id, number)`          | Số thứ tự tab trong phiên                                    |
| `bill_tabs`          | `(session_id, id)`              | Đích composite FK cùng phiên                                 |
| `bill_tabs`          | `(restaurant_id, id)`           | Unique ghép quán; chưa có FK tham chiếu                      |
| `order_batches`      | `(session_id, idempotency_key)` | Chặn gửi trùng theo phiên                                    |
| `order_item_options` | `(order_item_id, option_id)`    | Chống trùng option; phủ tiền tố `order_item_id`              |
| `payments`           | `tab_id`                        | Tối đa một khoản thanh toán mỗi tab                          |
| `payments`           | `sepay_transaction_id`          | Unique nullable; tối đa một khoản cho một giao dịch SePay    |
| `payment_qrs`        | `(tab_id, version)`             | Version QR theo tab                                          |
| `payment_qrs`        | `transfer_code`                 | Unique nullable; mã `SQ`, format `^SQ[0-9A-F]{12}$`          |
| `payment_qrs`        | `(restaurant_id, id)`           | Đích composite FK ghép quán của `sepay_transactions`         |
| `sepay_transactions` | `provider_transaction_id`       | Unique toàn cục; khóa chống trùng webhook                    |
| `sepay_transactions` | `(restaurant_id, id)`           | Đích composite FK ghép quán của `payments`                   |

## 4. Partial unique bắt buộc

### 4.1. Một phiên mở mỗi bàn

```sql
CREATE UNIQUE INDEX sessions_one_open_per_table
ON sessions (table_id)
WHERE status = 'OPEN';
```

Nguồn: `BR-001`. Service kiểm tra trước để trả lỗi thân thiện; index là ràng buộc cuối cùng.

### 4.2. Một yêu cầu mở theo phiên/tab

```sql
CREATE UNIQUE INDEX service_requests_one_open_call_staff_per_session
ON service_requests (session_id)
WHERE type = 'CALL_STAFF' AND status IN ('PENDING', 'ACKNOWLEDGED');

CREATE UNIQUE INDEX service_requests_one_open_request_bill_per_tab
ON service_requests (tab_id)
WHERE type = 'REQUEST_BILL' AND status IN ('PENDING', 'ACKNOWLEDGED');
```

Nguồn: `BR-057`, `BR-125`. `CALL_STAFF` mở mỗi phiên; `REQUEST_BILL` mở mỗi tab. Bấm lại khi đang mở trả bản ghi hiện có. Migration bill tabs đã bỏ index cũ `service_requests_one_open_per_type`.

### 4.3. Idempotency key của batch

Unique `order_batches_session_idempotency_key` trên `(session_id, idempotency_key)`. Nguồn: `OQ-10`, `D-034`; đây là composite unique thường (không phải partial), có từ migration init.

### 4.4. Version QR và QR còn hiệu lực

```sql
CREATE UNIQUE INDEX payment_qrs_tab_version_key
ON payment_qrs (tab_id, version);

CREATE UNIQUE INDEX payment_qrs_one_active
ON payment_qrs (tab_id)
WHERE invalidated_at IS NULL;
```

Nguồn: `D-035`/`OQ-11`, điều chỉnh theo `D-047`. Mỗi tab tối đa một QR còn hiệu lực; migration bill tabs đã bỏ unique theo phiên cũ.

### 4.5. Một Owner active mỗi quán

Partial unique `memberships_one_active_owner` trên `memberships(restaurant_id)` với `WHERE role = 'OWNER' AND status = 'ACTIVE'`. Nguồn: `D-001` và quyết định schema ngày 2026-12-16.

### 4.6. Tên bàn active không trùng trong quán

```sql
CREATE UNIQUE INDEX dining_tables_active_name
ON dining_tables (restaurant_id, lower(btrim(name)))
WHERE status = 'ACTIVE';
```

Nguồn: `D-030`. Không áp dụng unique tên cho bàn `INACTIVE` hoặc tên món/danh mục/tuỳ chọn.

### 4.7. Một ca thu ngân mở mỗi quán

Partial unique `cashier_shifts_one_open_per_restaurant` trên `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`. Nguồn: `D-044`, `BR-114`; migration `20261221010000_add_cashier_shifts`.

### 4.8. Hàng đợi đối soát SePay

Partial index (không unique) `sepay_transactions_review_queue` trên `sepay_transactions(restaurant_id, received_at DESC, id DESC) WHERE status = 'REVIEW'`, phục vụ tab **Cần xử lý** của chủ quán.

## 5. Index hiệu năng

Các index dưới đây đã có trong Prisma schema hoặc migration; tên index theo `map`/migration. Chưa chạy `EXPLAIN` hay benchmark query sâu (snapshot 2026-12-27).

### 5.1. Hàng đợi bếp

```sql
CREATE INDEX order_items_kitchen_queue
ON order_items (restaurant_id, due_at, created_at)
WHERE status IN ('PENDING', 'ACCEPTED', 'PREPARING');
```

Query bếp phải lọc thêm `sessions.status = 'OPEN'` để loại phiên đã đóng.

### 5.2. Báo cáo doanh thu

`payments_revenue_by_day` trên `payments(restaurant_id, confirmed_at)`. Báo cáo tính ngày theo `Asia/Ho_Chi_Minh`; index giúp lọc theo khoảng thời gian.

### 5.3. Yêu cầu đang mở

`service_requests_open_queue` trên `service_requests(restaurant_id, status, created_at)`, phục vụ danh sách yêu cầu; partial unique ở mục 4.2 chặn trùng. Ngoài ra có `service_requests_session_type_status` trên `(session_id, type, status)` và `service_requests_tab_type_status` trên `(tab_id, type, status)`.

### 5.4. Refresh token

`refresh_tokens_user_expiry` trên `refresh_tokens(user_id, expires_at)`; `token_hash` đã unique, index này phục vụ thu hồi và dọn token.

### 5.5. Tenant và tra cứu thường dùng

| Bảng                        | Index                                       | Cột                                                |
| --------------------------- | ------------------------------------------- | -------------------------------------------------- |
| `memberships`               | `memberships_tenant_role`                   | `(restaurant_id, role, status)`                    |
| `memberships`               | `memberships_tenant_status`                 | `(restaurant_id, status)`                          |
| `dining_tables`             | `dining_tables_tenant_status`               | `(restaurant_id, status)`                          |
| `menu_categories`           | `menu_categories_tenant`                    | `(restaurant_id)`                                  |
| `menu_items`                | `menu_items_tenant_status`                  | `(restaurant_id, status)`                          |
| `menu_items`                | `menu_items_tenant_category`                | `(restaurant_id, category_id)`                     |
| `menu_options`              | `menu_options_item_active`                  | `(menu_item_id, is_active, sort_order)`            |
| `sessions`                  | `sessions_tenant_status`                    | `(restaurant_id, status)`                          |
| `sessions`                  | `sessions_table_status`                     | `(table_id, status)`                               |
| `sessions`                  | `sessions_tenant_closed_at`                 | `(restaurant_id, closed_at)`                       |
| `session_table_moves`       | `session_table_moves_session_time`          | `(session_id, moved_at)`                           |
| `bill_tabs`                 | `bill_tabs_tenant_status`                   | `(restaurant_id, status)`                          |
| `bill_tabs`                 | `bill_tabs_session_status`                  | `(session_id, status)`                             |
| `bill_tabs`                 | `bill_tabs_tenant_closed_at`                | `(restaurant_id, closed_at)`                       |
| `order_batches`             | `order_batches_session_time`                | `(session_id, created_at)`                         |
| `order_items`               | `order_items_session_status`                | `(session_id, status)`                             |
| `order_items`               | `order_items_tab_status`                    | `(tab_id, status)`                                 |
| `order_items`               | `order_items_batch`                         | `(batch_id)`                                       |
| `order_items`               | `order_items_menu_item`                     | `(menu_item_id)`                                   |
| `order_item_tab_moves`      | `order_item_tab_moves_item_time`            | `(order_item_id, moved_at)`                        |
| `order_item_tab_moves`      | `order_item_tab_moves_tenant_time`          | `(restaurant_id, moved_at)`                        |
| `order_item_status_history` | `order_item_status_history_item_time`       | `(order_item_id, occurred_at)`                     |
| `order_item_status_history` | `order_item_status_history_tenant_time`     | `(restaurant_id, occurred_at)`                     |
| `payments`                  | `payments_tenant_reconciliation`            | `(restaurant_id, reconciliation)`                  |
| `payment_qrs`               | `payment_qrs_tab_active`                    | `(tab_id, invalidated_at)`                         |
| `sepay_transactions`        | `sepay_transactions_tenant_qr`              | `(restaurant_id, payment_qr_id)`                   |
| `sepay_transactions`        | `sepay_transactions_tenant_status_received` | `(restaurant_id, status, received_at)`             |
| `sepay_transactions`        | `sepay_transactions_tenant_received`        | `(restaurant_id, received_at)`                     |
| `cashier_shifts`            | `cashier_shifts_tenant_opened_at`           | `(restaurant_id, opened_at DESC, id DESC)`         |
| `cashier_shifts`            | `cashier_shifts_tenant_status_opened_at`    | `(restaurant_id, status, opened_at DESC, id DESC)` |
| `audit_logs`                | `audit_logs_tenant_time`                    | `(restaurant_id, occurred_at)`                     |
| `audit_logs`                | `audit_logs_entity_time`                    | `(entity_type, entity_id, occurred_at)`            |

`order_item_options` không có index riêng cho `order_item_id`; unique `(order_item_id, option_id)` đã phủ tiền tố này. `order_items_kitchen_queue` (mục 5.1) và `sepay_transactions_review_queue` (mục 4.8) là partial index trong migration SQL.

Database `seatly_db` đã có dữ liệu và e2e chạy trên đó (snapshot 2026-12-27). Chưa chạy `EXPLAIN`/benchmark query sâu; benchmark API nhẹ đo end-to-end tuần tự (xem [hồ sơ hardening](../../../tasks/done/m5-hardening/m5-hardening.md)).

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Check, unique và FK](./schema-constraints.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
