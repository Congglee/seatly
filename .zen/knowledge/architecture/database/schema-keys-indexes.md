---
title: Khóa và index schema
type: knowledge
status: active
updated: 2026-12-08
---

# Khóa và index schema

> TL;DR: DBML hiện chỉ mô tả khóa chính, unique và FK; chưa có index hiệu năng hay partial index. Brief rev2 đã chốt partial unique phiên mở và unique idempotency; partial unique cho yêu cầu mở và QR là đề xuất có nguồn. Index hàng đợi/báo cáo cũng là đề xuất có nguồn. Tài liệu này gom phần khóa và index; check constraint nằm ở `schema-constraints.md`.

## 1. Trạng thái nguồn

- `erd-full.dbml` có: khóa chính, unique, FK và kiểu cột.
- DBML **không có**: index hiệu năng, partial index, default, check constraint, on delete/update.
- Brief rev2 có: partial unique phiên mở, unique idempotency, index hàng đợi, index báo cáo, giới hạn `payment_reference`, `RESTRICT`.
- Chưa có `prisma/schema.prisma`; chưa chạy `prisma validate` hay migration.

## 2. Khóa chính

Tất cả bảng dùng `uuid` làm khóa chính, trừ ba bảng one-to-one dùng `restaurant_id` làm PK:

| Bảng                          | PK              |
| ----------------------------- | --------------- |
| `restaurant_settings`         | `restaurant_id` |
| `restaurant_limits`           | `restaurant_id` |
| `restaurant_payment_accounts` | `restaurant_id` |
| Các bảng còn lại              | `id`            |

Đề xuất default `gen_random_uuid()` cho các cột `id`; DBML chưa ghi default.

## 3. Unique có trong DBML

| Bảng             | Cột                 | Ghi chú                        |
| ---------------- | ------------------- | ------------------------------ |
| `users`          | `email`             | Unique toàn cục                |
| `refresh_tokens` | `token_hash`        | Unique; hash SHA-256           |
| `memberships`    | `user_id`           | Một user một quán              |
| `dining_tables`  | `qr_token`          | Unique toàn cục                |
| `sessions`       | `payment_reference` | Unique; 6–20 ký tự             |
| `payments`       | `session_id`        | Một khoản thanh toán mỗi phiên |

## 4. Partial unique bắt buộc

### 4.1. Một phiên mở mỗi bàn

```sql
CREATE UNIQUE INDEX sessions_one_open_per_table
ON sessions (table_id)
WHERE status = 'OPEN';
```

Nguồn: BR-001. Index này là ràng buộc cuối cùng; service vẫn nên kiểm tra trước để trả lỗi thân thiện.

### 4.2. Một yêu cầu mở mỗi loại trong phiên

```sql
CREATE UNIQUE INDEX service_requests_one_open_per_type
ON service_requests (session_id, type)
WHERE status IN ('PENDING', 'ACKNOWLEDGED');
```

Nguồn: BR-057. Khi khách bấm lại, service trả bản ghi đang mở thay vì tạo mới.

### 4.3. Idempotency key của batch

```sql
CREATE UNIQUE INDEX order_batches_idempotency
ON order_batches (session_id, idempotency_key);
```

Nguồn: OQ-10 và brief rev2. DBML chưa khai báo unique; phải bổ sung trước khi làm API gửi món.

### 4.4. Version QR và QR còn hiệu lực

```sql
CREATE UNIQUE INDEX payment_qrs_version
ON payment_qrs (session_id, version);

CREATE UNIQUE INDEX payment_qrs_one_active
ON payment_qrs (session_id)
WHERE invalidated_at IS NULL;
```

Nguồn: OQ-11; partial unique là đề xuất. Index thứ hai bảo đảm mỗi phiên chỉ có một QR còn hiệu lực.

## 5. Index hiệu năng

Các index dưới đây là **đề xuất** trừ khi ghi rõ nguồn. Tên index chỉ là gợi ý; Prisma có thể sinh tên khác.

### 5.1. Hàng đợi bếp

Mục tiêu: lấy món đang hoạt động theo `due_at`, tie-break theo thời điểm gửi.

```sql
-- Target: cần bổ sung order_items.created_at
CREATE INDEX order_items_kitchen_queue
ON order_items (restaurant_id, due_at, created_at)
WHERE status IN ('PENDING', 'ACCEPTED', 'PREPARING');
```

Vấn đề: DBML chưa có `order_items.created_at`. Chọn một trong hai trước khi materialize:

1. Thêm `order_items.created_at` (đề xuất) để index đúng brief.
2. Dùng `(restaurant_id, due_at, id)` và join `order_batches.created_at` khi cần tie-break; chấp nhận index kém chính xác hơn.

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

CREATE INDEX order_items_session_status
ON order_items (session_id, status);

CREATE INDEX order_items_batch
ON order_items (batch_id);

CREATE INDEX order_item_options_item
ON order_item_options (order_item_id);

CREATE INDEX order_item_status_history_item_time
ON order_item_status_history (order_item_id, occurred_at);

CREATE INDEX audit_logs_tenant_time
ON audit_logs (restaurant_id, occurred_at);

CREATE INDEX audit_logs_entity_time
ON audit_logs (entity_type, entity_id, occurred_at);
```

Các index này là đề xuất dựa trên truy vấn chính; chưa có benchmark hay `EXPLAIN` vì chưa có database. Index `menu_options_item_active` dùng `sort_order`, hiện chưa có trong DBML; chỉ tạo được sau khi bổ sung cột.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Check và unique đề xuất](./schema-constraints.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
