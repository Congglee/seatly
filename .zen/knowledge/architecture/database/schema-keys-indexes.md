---
title: Khóa và index schema
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Khóa và index schema

> TL;DR: Schema Prisma đã materialize và validate ngày 2026-12-16; các unique thường nằm trong Prisma schema, còn partial unique/partial index/CHECK đã nằm trong migration SQL và apply trên Neon `seatly_db`. Tài liệu này gom khóa, unique và index hiện có; check constraint nằm ở `schema-constraints.md`.

## 1. Trạng thái nguồn

- `apps/api/prisma/schema.prisma` đã có: PK, unique, FK, index thường và default; `prisma validate` đã pass.
- `erd-full.dbml` đã được đồng bộ ngày 27/12/2026 theo `schema.prisma` (25 bảng, gồm `bill_tabs`/`order_item_tab_moves`). Các unique dưới đây phản ánh Prisma schema/migration hiện tại.
- Partial unique/partial index/CHECK nằm trong migration `20261216000000_init` và các migration bổ sung `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261227000000_add_bill_tabs`. Danh sách partial unique nằm ở mục 4; migration bill tabs đã apply trên Neon `seatly_db`, còn các migration trước đã apply theo tài liệu triển khai.

## 2. Khóa chính

Tất cả bảng dùng `uuid` làm khóa chính, trừ ba bảng one-to-one dùng `restaurant_id` làm PK:

| Bảng                          | PK              |
| ----------------------------- | --------------- |
| `restaurant_settings`         | `restaurant_id` |
| `restaurant_limits`           | `restaurant_id` |
| `restaurant_payment_accounts` | `restaurant_id` |
| Các bảng còn lại              | `id`            |

Các cột `id` dùng default `gen_random_uuid()` trong Prisma/migration (DBML không ghi default).

## 3. Unique trong Prisma schema/migration

| Bảng                 | Cột                             | Ghi chú                                                       |
| -------------------- | ------------------------------- | ------------------------------------------------------------- |
| `users`              | `email`                         | Unique toàn cục                                               |
| `refresh_tokens`     | `token_hash`                    | Unique; hash SHA-256                                          |
| `refresh_tokens`     | `replaced_by_token_id`          | Unique; self FK, cho phép `NULL`                              |
| `memberships`        | `user_id`                       | Một user một quán                                             |
| `dining_tables`      | `qr_token`                      | Unique toàn cục                                               |
| `bill_tabs`          | `payment_reference`             | Unique; 6–20 ký tự, format `^SL[0-9A-F]{12}$`                 |
| `bill_tabs`          | `(session_id, number)`          | Composite unique; số thứ tự tab trong phiên                   |
| `bill_tabs`          | `(session_id, id)`              | Composite unique; đích FK tab thuộc đúng phiên                |
| `order_batches`      | `(session_id, idempotency_key)` | Composite unique; chặn gửi trùng theo phiên                   |
| `order_item_options` | `(order_item_id, option_id)`    | Composite unique; chống trùng option                          |
| `payments`           | `tab_id`                        | Một khoản thanh toán mỗi tab                                  |
| `payments`           | `sepay_transaction_id`          | Unique nullable; tối đa một khoản thu cho một giao dịch SePay |
| `payment_qrs`        | `(tab_id, version)`             | Composite unique; version QR theo tab                         |
| `payment_qrs`        | `transfer_code`                 | Unique nullable; mã `SQ` theo từng QR                         |
| `payment_qrs`        | `(restaurant_id, id)`           | Composite unique; đích FK ghép quán của `sepay_transactions`  |
| `sepay_transactions` | `provider_transaction_id`       | Unique toàn cục; khóa chống trùng webhook                     |
| `sepay_transactions` | `(restaurant_id, id)`           | Composite unique; đích FK ghép quán của `payments`            |

## 4. Partial unique bắt buộc

### 4.1. Một phiên mở mỗi bàn

```sql
CREATE UNIQUE INDEX sessions_one_open_per_table
ON sessions (table_id)
WHERE status = 'OPEN';
```

Nguồn: BR-001. Index này là ràng buộc cuối cùng; service vẫn nên kiểm tra trước để trả lỗi thân thiện.

### 4.2. Một yêu cầu mở theo phiên/tab

```sql
CREATE UNIQUE INDEX service_requests_one_open_call_staff_per_session
ON service_requests (session_id)
WHERE type = 'CALL_STAFF' AND status IN ('PENDING', 'ACKNOWLEDGED');

CREATE UNIQUE INDEX service_requests_one_open_request_bill_per_tab
ON service_requests (tab_id)
WHERE type = 'REQUEST_BILL' AND status IN ('PENDING', 'ACKNOWLEDGED');
```

Nguồn: BR-057, BR-125. `CALL_STAFF` một yêu cầu mở mỗi phiên; `REQUEST_BILL` một yêu cầu mở mỗi tab. Khi khách bấm lại, service trả bản ghi đang mở thay vì tạo mới.

### 4.3. Idempotency key của batch

```sql
CREATE UNIQUE INDEX order_batches_idempotency
ON order_batches (session_id, idempotency_key);
```

Nguồn: OQ-10 và brief rev2. DBML hiện tại đã khai báo composite unique; Prisma schema/migration enforce và có test e2e M3.

### 4.4. Version QR và QR còn hiệu lực

```sql
CREATE UNIQUE INDEX payment_qrs_tab_version_key
ON payment_qrs (tab_id, version);

CREATE UNIQUE INDEX payment_qrs_one_active
ON payment_qrs (tab_id)
WHERE invalidated_at IS NULL;
```

Nguồn: D-035/OQ-11, D-047. Index thứ hai bảo đảm mỗi tab chỉ có một QR còn hiệu lực.

### 4.5. Một Owner active mỗi quán

```sql
CREATE UNIQUE INDEX memberships_one_active_owner
ON memberships (restaurant_id)
WHERE role = 'OWNER' AND status = 'ACTIVE';
```

Nguồn: D-001 và quyết định M0 2026-12-16.

### 4.6. Tên bàn active không trùng trong quán

```sql
CREATE UNIQUE INDEX dining_tables_active_name
ON dining_tables (restaurant_id, lower(btrim(name)))
WHERE status = 'ACTIVE';
```

Nguồn: D-030. Không áp dụng unique tên cho bàn `INACTIVE` hoặc tên món/danh mục/tuỳ chọn.

### 4.7. Một ca thu ngân mở mỗi quán

```sql
CREATE UNIQUE INDEX cashier_shifts_one_open_per_restaurant
ON cashier_shifts (restaurant_id)
WHERE status = 'OPEN';
```

Nguồn: `D-044`, `BR-114`; migration `20261221010000_add_cashier_shifts`.

### 4.8. Hàng đợi đối soát SePay

```sql
CREATE INDEX sepay_transactions_review_queue
ON sepay_transactions (restaurant_id, received_at DESC, id DESC)
WHERE status = 'REVIEW';
```

Partial index phục vụ tab **Cần xử lý** của chủ quán; không phải unique.

## 5. Index hiệu năng

Các index dưới đây là **đề xuất** trừ khi ghi rõ nguồn. Tên index chỉ là gợi ý; Prisma có thể sinh tên khác.

### 5.1. Hàng đợi bếp

Mục tiêu: lấy món đang hoạt động theo `due_at`, tie-break theo thời điểm gửi.

```sql
CREATE INDEX order_items_kitchen_queue
ON order_items (restaurant_id, due_at, created_at)
WHERE status IN ('PENDING', 'ACCEPTED', 'PREPARING');
```

`order_items.created_at` đã có trong schema Prisma; partial index này đã đưa vào migration SQL. Query bếp phải join/lọc thêm `sessions.status = 'OPEN'` để loại phiên đã đóng.

### 5.2. Báo cáo doanh thu

```sql
CREATE INDEX payments_revenue_by_day
ON payments (restaurant_id, confirmed_at);
```

Nguồn: brief rev2. Báo cáo tính ngày theo `Asia/Ho_Chi_Minh`; index chỉ giúp lọc theo khoảng thời gian.

### 5.3. Yêu cầu đang mở

```sql
CREATE INDEX service_requests_open_queue
ON service_requests (restaurant_id, status, created_at);
```

Nguồn: brief rev2. Partial unique ở mục 4.2 chặn trùng; index này phục vụ danh sách.

### 5.4. Refresh token

```sql
CREATE INDEX refresh_tokens_user_expiry
ON refresh_tokens (user_id, expires_at);
```

Nguồn: brief rev2. `token_hash` đã unique; index này phục vụ thu hồi và dọn token.

### 5.5. Tenant và tra cứu thường dùng

```sql
CREATE INDEX memberships_tenant_role
ON memberships (restaurant_id, role, status);

CREATE INDEX dining_tables_tenant_status
ON dining_tables (restaurant_id, status);

CREATE INDEX menu_categories_tenant
ON menu_categories (restaurant_id);

CREATE INDEX menu_items_tenant_status
ON menu_items (restaurant_id, status);

CREATE INDEX menu_items_tenant_category
ON menu_items (restaurant_id, category_id);

CREATE INDEX menu_options_item_active
ON menu_options (menu_item_id, is_active, sort_order);

CREATE INDEX sessions_tenant_status
ON sessions (restaurant_id, status);

CREATE INDEX sessions_table_status
ON sessions (table_id, status);

CREATE INDEX session_table_moves_session_time
ON session_table_moves (session_id, moved_at);

CREATE INDEX order_batches_session_time
ON order_batches (session_id, created_at);

CREATE INDEX bill_tabs_tenant_status ON bill_tabs (restaurant_id, status);
CREATE INDEX bill_tabs_session_status ON bill_tabs (session_id, status);
CREATE INDEX bill_tabs_tenant_closed_at ON bill_tabs (restaurant_id, closed_at);

CREATE INDEX order_items_session_status
ON order_items (session_id, status);

CREATE INDEX order_items_tab_status
ON order_items (tab_id, status);

CREATE INDEX order_items_batch
ON order_items (batch_id);

CREATE INDEX order_item_tab_moves_item_time ON order_item_tab_moves (order_item_id, moved_at);
CREATE INDEX order_item_tab_moves_tenant_time ON order_item_tab_moves (restaurant_id, moved_at);

CREATE INDEX order_item_options_item
ON order_item_options (order_item_id);

CREATE INDEX order_item_status_history_item_time
ON order_item_status_history (order_item_id, occurred_at);

CREATE INDEX audit_logs_tenant_time
ON audit_logs (restaurant_id, occurred_at);

CREATE INDEX audit_logs_entity_time
ON audit_logs (entity_type, entity_id, occurred_at);
```

Các index nền đã được tạo trong Prisma/migration init; các migration bổ sung thêm index cho vận hành hiện tại:

```sql
CREATE INDEX sessions_tenant_closed_at ON sessions (restaurant_id, closed_at);
CREATE INDEX order_item_status_history_tenant_time ON order_item_status_history (restaurant_id, occurred_at);
CREATE INDEX payments_tenant_reconciliation ON payments (restaurant_id, reconciliation);
CREATE INDEX sepay_transactions_tenant_qr ON sepay_transactions (restaurant_id, payment_qr_id);
CREATE INDEX sepay_transactions_tenant_status_received ON sepay_transactions (restaurant_id, status, received_at);
CREATE INDEX sepay_transactions_tenant_received ON sepay_transactions (restaurant_id, received_at);
CREATE INDEX cashier_shifts_tenant_opened_at ON cashier_shifts (restaurant_id, opened_at DESC, id DESC);
CREATE INDEX cashier_shifts_tenant_status_opened_at ON cashier_shifts (restaurant_id, status, opened_at DESC, id DESC);
```

Database `seatly_db` đã có dữ liệu và e2e M1–M5 chạy trên đó. Chưa chạy `EXPLAIN`/benchmark query sâu; benchmark API nhẹ M5 đo end-to-end tuần tự (xem [m5-hardening](../../../tasks/done/m5-hardening/m5-hardening.md)). Index `menu_options_item_active` dùng `sort_order`, cột đã được bổ sung khi materialize.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Check và unique đề xuất](./schema-constraints.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
