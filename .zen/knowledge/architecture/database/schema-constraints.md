---
title: Check, unique đề xuất và FK
type: knowledge
status: active
updated: 2026-12-20
---

# Check, unique đề xuất và FK

> TL;DR: Các check constraint, unique và partial unique dưới đây đã được chốt ngày 2026-12-16, đưa vào migration SQL đầu tiên và apply thành công trên Neon database `seatly_db`. Prisma schema validate pass; đã xác nhận 23 CHECK constraint và 6 partial index tồn tại trong database.

## 1. Check constraints

### 1.1. Đã chốt

```sql
ALTER TABLE restaurant_settings
ADD CONSTRAINT restaurant_settings_session_warning_range
CHECK (session_warning_minutes BETWEEN 1 AND 1440);

ALTER TABLE sessions
ADD CONSTRAINT sessions_payment_reference_length
CHECK (char_length(payment_reference) BETWEEN 6 AND 20);
```

Nguồn: brief rev2.

### 1.2. Đã chốt đưa vào migration SQL

```sql
ALTER TABLE restaurant_limits
ADD CONSTRAINT restaurant_limits_positive
CHECK (max_tables > 0 AND max_menu_items > 0 AND max_staff > 0);

ALTER TABLE restaurant_settings
ADD CONSTRAINT restaurant_settings_ranges
CHECK (
  kitchen_capacity >= 1
  AND kitchen_buffer_minutes >= 0
  AND crowded_item_threshold >= 1
  AND crowded_wait_minutes >= 1
);

ALTER TABLE menu_items
ADD CONSTRAINT menu_items_values
CHECK (price_vnd >= 0 AND prep_minutes > 0);

ALTER TABLE menu_options
ADD CONSTRAINT menu_options_sort_order
CHECK (sort_order >= 0);

ALTER TABLE order_items
ADD CONSTRAINT order_items_values
CHECK (quantity > 0 AND unit_price_vnd >= 0 AND prep_minutes > 0);

ALTER TABLE order_item_options
ADD CONSTRAINT order_item_options_sort_order
CHECK (sort_order >= 0);

ALTER TABLE payments
ADD CONSTRAINT payments_amounts
CHECK (amount_due_vnd >= 0 AND amount_received_vnd >= 0);

ALTER TABLE payment_qrs
ADD CONSTRAINT payment_qrs_version_positive
CHECK (version >= 1 AND amount_vnd >= 0);
```

Các check này đã được chốt ngày 2026-12-16 và đã nằm trong migration SQL đầu tiên (Prisma schema không biểu diễn CHECK). Bổ sung thêm các check đã chốt:

```sql
-- users: email đã chuẩn hoá lowercase + trim
ALTER TABLE users ADD CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)));

-- dining_tables: capacity nullable nhưng nếu có phải dương
ALTER TABLE dining_tables ADD CONSTRAINT dining_tables_capacity_positive CHECK (capacity IS NULL OR capacity > 0);

-- sessions: payment_reference format; actor/trạng thái đóng nhất quán
ALTER TABLE sessions ADD CONSTRAINT sessions_payment_reference_format CHECK (payment_reference ~ '^SL[0-9A-F]{12}$');
ALTER TABLE sessions ADD CONSTRAINT sessions_opened_actor_check CHECK (
  (opened_by_type = 'GUEST' AND opened_by_membership_id IS NULL)
  OR (opened_by_type IN ('OWNER', 'EMPLOYEE') AND opened_by_membership_id IS NOT NULL)
);
ALTER TABLE sessions ADD CONSTRAINT sessions_closed_state_check CHECK (
  (status = 'OPEN' AND closed_at IS NULL AND close_reason IS NULL AND closed_by_membership_id IS NULL)
  OR (status = 'CLOSED' AND closed_at IS NOT NULL AND close_reason IS NOT NULL AND closed_by_membership_id IS NOT NULL)
);
ALTER TABLE sessions ADD CONSTRAINT sessions_voided_note_check CHECK (
  close_reason IS DISTINCT FROM 'VOIDED' OR (close_note IS NOT NULL AND btrim(close_note) <> '')
);

-- session_table_moves: chuyển sang bàn khác
ALTER TABLE session_table_moves ADD CONSTRAINT session_table_moves_distinct_tables CHECK (from_table_id <> to_table_id);

-- order_item_status_history: actor hợp lệ, có lý do khi staff/kitchen reject/cancel
ALTER TABLE order_item_status_history ADD CONSTRAINT order_item_status_history_actor_check CHECK (
  (actor_type = 'GUEST' AND actor_membership_id IS NULL)
  OR (actor_type IN ('OWNER', 'EMPLOYEE', 'KITCHEN') AND actor_membership_id IS NOT NULL)
);
ALTER TABLE order_item_status_history ADD CONSTRAINT order_item_status_history_reason_check CHECK (
  NOT (to_status IN ('REJECTED', 'CANCELLED') AND actor_type <> 'GUEST' AND (note IS NULL OR btrim(note) = ''))
);

-- payments: reconciliation khớp số tiền; note bắt buộc khi thiếu/thừa
ALTER TABLE payments ADD CONSTRAINT payments_reconciliation_check CHECK (
  (reconciliation = 'EXACT' AND amount_received_vnd = amount_due_vnd)
  OR (reconciliation = 'UNDERPAID' AND amount_received_vnd < amount_due_vnd)
  OR (reconciliation = 'OVERPAID' AND amount_received_vnd > amount_due_vnd)
);
ALTER TABLE payments ADD CONSTRAINT payments_reconciliation_note_check CHECK (
  (reconciliation = 'EXACT' AND reconciliation_note IS NULL)
  OR (reconciliation IN ('UNDERPAID', 'OVERPAID') AND reconciliation_note IS NOT NULL AND btrim(reconciliation_note) <> '')
);

-- refresh_tokens: chuỗi rotation hợp lệ
ALTER TABLE refresh_tokens ADD CONSTRAINT refresh_tokens_replacement_check CHECK (
  replaced_by_token_id IS NULL OR (revoked_at IS NOT NULL AND replaced_by_token_id <> id)
);
```

### 1.3. Check lịch sử trạng thái

Brief rev2 nói "giữ history CHECK" nhưng chưa nêu biểu thức. Đã đưa vào migration SQL:

```sql
ALTER TABLE order_item_status_history
ADD CONSTRAINT order_item_status_history_changed
CHECK (from_status IS NULL OR from_status <> to_status);
```

Bảng chuyển trạng thái hợp lệ nên enforce ở service hoặc bằng trigger; CHECK không đủ để biểu diễn toàn bộ state machine. Nếu muốn enforce ở DB, cần một bảng `allowed_transitions` hoặc trigger.

### 1.4. Check nhất quán phiên và thanh toán

Cập nhật 2026-12-20: các check tương ứng đã có trong migration; `payments.amount_due_vnd` khớp bill do service/transaction đảm bảo:

- `sessions.status = 'CLOSED'` thì `closed_at` và `close_reason` phải có giá trị.
- `sessions.status = 'OPEN'` thì `closed_at` và `close_reason` phải null.
- `payments.reconciliation = 'EXACT'` khi `amount_received_vnd = amount_due_vnd`; `UNDERPAID` khi nhỏ hơn; `OVERPAID` khi lớn hơn.
- `payments.amount_due_vnd` phải khớp bill tại thời điểm đóng; không tính lại sau.

## 2. Unique đã chốt ngày 2026-12-16

| Ràng buộc                                                                   | Lý do                               | Cách enforce                       |
| --------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------- |
| `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`     | Một Owner active một quán           | Partial unique trong SQL migration |
| `dining_tables(restaurant_id, lower(btrim(name))) WHERE status = 'ACTIVE'`  | Tránh trùng tên bàn đang hoạt động  | Partial unique trong SQL migration |
| `payment_qrs(session_id) WHERE invalidated_at IS NULL`                      | Mỗi phiên một QR còn hiệu lực       | Partial unique trong SQL migration |
| `order_item_options(order_item_id, option_id)`                              | Tránh trùng tuỳ chọn trong một dòng | Unique trong Prisma schema         |
| `payment_qrs(session_id, version)`                                          | Version QR không trùng              | Unique trong Prisma schema         |
| `order_batches(session_id, idempotency_key)`                                | Chống gửi trùng                     | Unique trong Prisma schema         |
| Tên danh mục/món/tuỳ chọn không unique ở DB; service kiểm tra trùng nếu cần | Tránh vướng bản ghi ẩn/ngừng        | Quyết định chủ động defer          |

## 3. FK và on delete

- Brief rev2 chọn `RESTRICT`; DDL đã materialize trong migration init với FK `onDelete: Restrict`, `onUpdate: Restrict`.
- Không dùng `CASCADE` cho dữ liệu lịch sử (`order_item_options`, `order_item_status_history`, `audit_logs`).
- Các bảng one-to-one dùng PK = FK; xoá quán sẽ bị chặn bởi `RESTRICT`.
- Composite FK `(restaurant_id, id)` là hardening, chưa dùng ở v1 (D-025).

## 4. Khoảng trống đã xử lý khi materialize

1. [x] Thêm `order_items.created_at` và `updated_at`.
2. [x] Thêm `sessions.opened_at`, `opened_by_membership_id`, `closed_by_membership_id`, `close_note`.
3. [x] Thêm `order_item_status_history.note`/actor membership.
4. [x] Gộp lý do thiếu/thừa thành `payments.reconciliation_note` và thêm `confirmed_by_membership_id`.
5. [x] Thêm `audit_logs.old_values`/`new_values` JSONB nullable.
6. [x] Thêm `menu_options.sort_order` và `order_item_options.sort_order`.
7. [x] Thêm unique `order_batches(session_id, idempotency_key)`.
8. [x] Thêm `users.password_hash`; chốt refresh token TTL/rotation/replaced_by.
9. [x] Chốt default cho `id`, `created_at`, `updated_at`, `status`, settings/limits.
10. [x] Chốt các unique/partial unique ở mục 2; phần `CHECK` đã nằm trong SQL migration.

Đã chạy migration/seed và integration test tenant skeleton trên Neon `seatly_db` ngày 2026-12-16. Cập nhật 2026-12-20: các flow M1–M4 và M5 đã có e2e kiểm chứng state machine, idempotency, thanh toán/QR, quota, audit và concurrency ở các điểm chính; kiểm thử âm từng CHECK constraint vật lý đầy đủ vẫn chưa chạy.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Câu hỏi mở](./schema-open-questions.md)
