---
title: Check, unique đề xuất và FK
type: knowledge
status: active
updated: 2026-12-08
---

# Check, unique đề xuất và FK

> TL;DR: Phần này gom các check constraint, unique còn đề xuất, hành vi FK và danh sách khoảng trống phải xử lý trước khi materialize. Trong phần check constraint, chỉ `session_warning_minutes` và độ dài `payment_reference` là đã chốt trong brief rev2; phần còn lại cần xác nhận.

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

### 1.2. Đề xuất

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

Các check này chưa được chốt; phải xác nhận trước khi viết migration. Hai check dùng `sort_order` chỉ chạy được sau khi bổ sung cột vào `menu_options` và `order_item_options`.

### 1.3. Check lịch sử trạng thái

Brief rev2 nói "giữ history CHECK" nhưng chưa nêu biểu thức. Đề xuất tối thiểu:

```sql
ALTER TABLE order_item_status_history
ADD CONSTRAINT order_item_status_history_changed
CHECK (from_status IS NULL OR from_status <> to_status);
```

Bảng chuyển trạng thái hợp lệ nên enforce ở service hoặc bằng trigger; CHECK không đủ để biểu diễn toàn bộ state machine. Nếu muốn enforce ở DB, cần một bảng `allowed_transitions` hoặc trigger.

### 1.4. Check nhất quán phiên và thanh toán

Đề xuất service-level, không nhất thiết DB:

- `sessions.status = 'CLOSED'` thì `closed_at` và `close_reason` phải có giá trị.
- `sessions.status = 'OPEN'` thì `closed_at` và `close_reason` phải null.
- `payments.reconciliation = 'EXACT'` khi `amount_received_vnd = amount_due_vnd`; `UNDERPAID` khi nhỏ hơn; `OVERPAID` khi lớn hơn.
- `payments.amount_due_vnd` phải khớp bill tại thời điểm đóng; không tính lại sau.

## 2. Unique đề xuất, chưa chốt

| Ràng buộc                                                               | Lý do                               | Trạng thái                          |
| ----------------------------------------------------------------------- | ----------------------------------- | ----------------------------------- |
| `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'` | Một Owner một quán                  | Cần chốt; hiện chỉ service kiểm tra |
| `dining_tables(restaurant_id, lower(name))`                             | Tránh trùng tên bàn                 | Đề xuất                             |
| `menu_categories(restaurant_id, lower(name))`                           | Tránh trùng tên danh mục            | Đề xuất                             |
| `menu_items(restaurant_id, lower(name))`                                | Tránh trùng tên món                 | Đề xuất                             |
| `menu_options(menu_item_id, lower(name))`                               | Tránh trùng tuỳ chọn                | Đề xuất                             |
| `order_item_options(order_item_id, option_id)`                          | Tránh trùng tuỳ chọn trong một dòng | Đề xuất                             |
| `payment_qrs(session_id, version)`                                      | Version QR không trùng              | Đề xuất, nên chốt                   |
| `order_batches(session_id, idempotency_key)`                            | Chống gửi trùng                     | Bắt buộc, chưa có trong DBML        |

## 3. FK và on delete

- Brief rev2 chọn `RESTRICT`; chưa có DDL thật.
- Không dùng `CASCADE` cho dữ liệu lịch sử (`order_item_options`, `order_item_status_history`, `audit_logs`).
- Các bảng one-to-one dùng PK = FK; xoá quán sẽ bị chặn bởi `RESTRICT`.
- Composite FK `(restaurant_id, id)` là hardening, chưa dùng ở v1 (D-025).

## 4. Khoảng trống phải xử lý trước khi materialize

1. Thêm `order_items.created_at` hoặc chốt index thay thế.
2. Thêm `sessions.opened_at`/`created_at` để tính thời lượng phiên.
3. Thêm `order_item_status_history.note`/lý do từ chối, huỷ.
4. Thêm lý do thiếu/thừa trong `payments`.
5. Thêm before/after trong `audit_logs`.
6. Thêm `menu_options.sort_order` và `order_item_options.sort_order`.
7. Thêm unique `order_batches(session_id, idempotency_key)`.
8. Thêm `users.password_hash` và chốt auth/refresh token.
9. Chốt default cho các cột `created_at`, `id`, `status`.
10. Chốt các unique đề xuất ở mục 2.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Câu hỏi mở](./schema-open-questions.md)
