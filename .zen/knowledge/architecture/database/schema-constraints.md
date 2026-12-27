---
title: Check, unique đề xuất và FK
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Check, unique đề xuất và FK

> TL;DR: Các check constraint, unique và partial unique dưới đây đã được chốt và bổ sung qua các migration SePay, cashier shifts, avatar và `20261227000000_add_bill_tabs`. `payment_reference` chuyển từ `sessions` sang `bill_tabs`; `order_items`/`payments`/`payment_qrs`/`service_requests` có `tab_id` với composite FK cùng phiên, CHECK và partial unique theo tab. Prisma schema validate pass; toàn bộ migration đã apply trên Neon `seatly_db`.

## 1. Check constraints

### 1.1. Đã chốt

```sql
ALTER TABLE restaurant_settings
ADD CONSTRAINT restaurant_settings_session_warning_range
CHECK (session_warning_minutes BETWEEN 1 AND 1440);

ALTER TABLE bill_tabs
ADD CONSTRAINT bill_tabs_payment_reference_length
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
CHECK (version >= 1 AND amount_vnd > 0);
```

Các check này đã được chốt ngày 2026-12-16 và đã nằm trong migration SQL đầu tiên (Prisma schema không biểu diễn CHECK). Bổ sung thêm các check đã chốt:

```sql
-- users: email đã chuẩn hoá lowercase + trim
ALTER TABLE users ADD CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)));

-- dining_tables: capacity nullable nhưng nếu có phải dương
ALTER TABLE dining_tables ADD CONSTRAINT dining_tables_capacity_positive CHECK (capacity IS NULL OR capacity > 0);

-- bill_tabs: payment_reference format, số thứ tự, nhãn và actor/trạng thái đóng
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_payment_reference_format CHECK (payment_reference ~ '^SL[0-9A-F]{12}$');
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_number_positive CHECK (number > 0);
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_label_check CHECK (char_length(btrim(label)) BETWEEN 1 AND 50);
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_opened_actor_check CHECK (
  (opened_by_type = 'GUEST' AND opened_by_membership_id IS NULL)
  OR (opened_by_type IN ('OWNER', 'EMPLOYEE') AND opened_by_membership_id IS NOT NULL)
);
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_closed_state_check CHECK (
  (status = 'OPEN' AND closed_at IS NULL AND close_reason IS NULL AND close_source IS NULL AND closed_by_membership_id IS NULL)
  OR (status = 'CLOSED' AND closed_at IS NOT NULL AND close_reason IS NOT NULL AND (
    (close_source = 'MANUAL' AND closed_by_membership_id IS NOT NULL)
    OR (close_source = 'SEPAY' AND closed_by_membership_id IS NULL AND close_reason = 'PAYMENT_CONFIRMED')
  ))
);
ALTER TABLE bill_tabs ADD CONSTRAINT bill_tabs_voided_note_check CHECK (
  close_reason IS DISTINCT FROM 'VOIDED' OR (close_note IS NOT NULL AND btrim(close_note) <> '')
);

-- sessions: actor/trạng thái đóng nhất quán (payment_reference đã bỏ)
ALTER TABLE sessions ADD CONSTRAINT sessions_opened_actor_check CHECK (
  (opened_by_type = 'GUEST' AND opened_by_membership_id IS NULL)
  OR (opened_by_type IN ('OWNER', 'EMPLOYEE') AND opened_by_membership_id IS NOT NULL)
);
-- Định nghĩa mới thay thế bản init trong migration SePay:
ALTER TABLE sessions ADD CONSTRAINT sessions_closed_state_check CHECK (
  (status = 'OPEN' AND closed_at IS NULL AND close_reason IS NULL AND close_source IS NULL AND closed_by_membership_id IS NULL)
  OR (status = 'CLOSED' AND closed_at IS NOT NULL AND close_reason IS NOT NULL AND (
    (close_source = 'MANUAL' AND closed_by_membership_id IS NOT NULL)
    OR (close_source = 'SEPAY' AND closed_by_membership_id IS NULL AND close_reason = 'PAYMENT_CONFIRMED')
  ))
);
ALTER TABLE sessions ADD CONSTRAINT sessions_voided_note_check CHECK (
  close_reason IS DISTINCT FROM 'VOIDED' OR (close_note IS NOT NULL AND btrim(close_note) <> '')
);

-- session_table_moves và order_item_tab_moves: chuyển sang đích khác
ALTER TABLE session_table_moves ADD CONSTRAINT session_table_moves_distinct_tables CHECK (from_table_id <> to_table_id);
ALTER TABLE order_item_tab_moves ADD CONSTRAINT order_item_tab_moves_distinct_tabs CHECK (from_tab_id <> to_tab_id);

-- service_requests: CALL_STAFF không gắn tab; REQUEST_BILL bắt buộc gắn tab
ALTER TABLE service_requests ADD CONSTRAINT service_requests_tab_scope_check CHECK (
  (type = 'CALL_STAFF' AND tab_id IS NULL)
  OR (type = 'REQUEST_BILL' AND tab_id IS NOT NULL)
);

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

### 1.2.1. Check bổ sung cho SePay, ca thu ngân và avatar

```sql
-- payment_qrs: transfer_code và bill_fingerprint đi cùng cặp, đúng format
ALTER TABLE payment_qrs ADD CONSTRAINT payment_qrs_transfer_identity_check CHECK (
  (transfer_code IS NULL AND bill_fingerprint IS NULL)
  OR (transfer_code IS NOT NULL AND bill_fingerprint IS NOT NULL
      AND transfer_code ~ '^SQ[0-9A-F]{12}$' AND bill_fingerprint ~ '^[0-9a-f]{64}$')
);

-- payments: nguồn xác nhận thủ công/tự động nhất quán
ALTER TABLE payments ADD CONSTRAINT payments_confirmation_source_check CHECK (
  (confirmation_source = 'MANUAL' AND confirmed_by_membership_id IS NOT NULL
    AND (method <> 'CASH' OR sepay_transaction_id IS NULL))
  OR (confirmation_source = 'SEPAY' AND confirmed_by_membership_id IS NULL
    AND sepay_transaction_id IS NOT NULL AND method = 'VIETQR'
    AND reconciliation = 'EXACT' AND amount_due_vnd > 0
    AND amount_received_vnd = amount_due_vnd)
);

-- sepay_transactions
ALTER TABLE sepay_transactions ADD CONSTRAINT sepay_transactions_amount_positive CHECK (amount_vnd > 0);
ALTER TABLE sepay_transactions ADD CONSTRAINT sepay_transactions_transfer_code_format CHECK (
  transfer_code IS NULL OR transfer_code ~ '^SQ[0-9A-F]{12}$'
);
ALTER TABLE sepay_transactions ADD CONSTRAINT sepay_transactions_state_check CHECK (
  (status = 'WAITING_SERVICE' AND payment_qr_id IS NOT NULL AND waiting_started_at IS NOT NULL
    AND resolved_at IS NULL AND resolved_by_membership_id IS NULL AND resolution_note IS NULL)
  OR (status = 'REVIEW' AND resolved_at IS NULL AND resolved_by_membership_id IS NULL AND resolution_note IS NULL)
  OR (status = 'APPLIED' AND payment_qr_id IS NOT NULL AND resolved_at IS NOT NULL AND (
    (resolved_by_membership_id IS NULL AND resolution_note IS NULL)
    OR (resolved_by_membership_id IS NOT NULL AND resolution_note IS NOT NULL AND btrim(resolution_note) <> '')
  ))
  OR (status = 'DISMISSED' AND resolved_at IS NOT NULL AND resolved_by_membership_id IS NOT NULL
    AND resolution_note IS NOT NULL AND btrim(resolution_note) <> '')
);

-- cashier_shifts
ALTER TABLE cashier_shifts ADD CONSTRAINT cashier_shifts_opening_cash_nonnegative CHECK (opening_cash_vnd >= 0);
ALTER TABLE cashier_shifts ADD CONSTRAINT cashier_shifts_counted_cash_nonnegative CHECK (
  counted_cash_vnd IS NULL OR counted_cash_vnd >= 0
);
ALTER TABLE cashier_shifts ADD CONSTRAINT cashier_shifts_totals_nonnegative CHECK (
  cash_revenue_vnd >= 0 AND transfer_revenue_vnd >= 0 AND total_revenue_vnd >= 0
  AND expected_cash_vnd >= 0 AND payment_count >= 0
);
ALTER TABLE cashier_shifts ADD CONSTRAINT cashier_shifts_totals_match CHECK (
  total_revenue_vnd = cash_revenue_vnd + transfer_revenue_vnd
  AND expected_cash_vnd = opening_cash_vnd + cash_revenue_vnd
);
ALTER TABLE cashier_shifts ADD CONSTRAINT cashier_shifts_state_check CHECK (
  (status = 'OPEN' AND closed_at IS NULL AND closed_by_membership_id IS NULL
    AND counted_cash_vnd IS NULL AND cash_difference_vnd IS NULL AND difference_reason IS NULL)
  OR (status = 'CLOSED' AND closed_at IS NOT NULL AND closed_by_membership_id IS NOT NULL
    AND counted_cash_vnd IS NOT NULL AND cash_difference_vnd IS NOT NULL
    AND cash_difference_vnd = counted_cash_vnd - expected_cash_vnd
    AND ((cash_difference_vnd = 0 AND difference_reason IS NULL)
      OR (cash_difference_vnd <> 0 AND difference_reason IS NOT NULL AND btrim(difference_reason) <> '')))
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

### 1.4. Check nhất quán phiên, tab và thanh toán

Cập nhật 2026-12-27: các check tương ứng đã có trong migration; `payments.amount_due_vnd` khớp bill do service/transaction đảm bảo:

- `bill_tabs` có CHECK trạng thái đóng/nguồn đóng/actor/voided đã nêu ở mục 1.2; `sessions` tổng hợp lý do/nguồn/người đóng/ghi chú theo sự kiện đóng tab cuối cùng.
- `sessions.status = 'CLOSED'` thì `closed_at`, `close_reason`, `close_source` phải có giá trị; nguồn `MANUAL` cần `closed_by_membership_id`, nguồn `SEPAY` để trống người đóng và chỉ áp dụng cho `PAYMENT_CONFIRMED`; `sessions.status = 'OPEN'` thì các cột đóng đều null.
- `bill_tabs.status = 'CLOSED'` thì `closed_at`, `close_reason`, `close_source` phải có giá trị; `MANUAL` cần `closed_by_membership_id`; `SEPAY` chỉ áp dụng cho `PAYMENT_CONFIRMED` và để trống người đóng; `VOIDED` cần `close_note`.
- `payments.reconciliation = 'EXACT'` khi `amount_received_vnd = amount_due_vnd`; `UNDERPAID` khi nhỏ hơn; `OVERPAID` khi lớn hơn.
- `payments.confirmation_source = 'SEPAY'` buộc `VIETQR`, `EXACT`, `sepay_transaction_id` có giá trị, `confirmed_by_membership_id` null.
- `payments.amount_due_vnd` phải khớp bill của tab tại thời điểm đóng tab; không tính lại sau.

## 2. Unique hiện có (cập nhật theo `D-047`)

| Ràng buộc                                                                   | Lý do                                   | Cách enforce                           |
| --------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------- |
| `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`     | Một Owner active một quán               | Partial unique trong SQL migration     |
| `dining_tables(restaurant_id, lower(btrim(name))) WHERE status = 'ACTIVE'`  | Tránh trùng tên bàn đang hoạt động      | Partial unique trong SQL migration     |
| `bill_tabs.payment_reference`                                               | Mã chuyển khoản không trùng             | Unique trong Prisma/migration          |
| `bill_tabs(session_id, number)`                                             | Số thứ tự tab tăng duy nhất trong phiên | Unique trong Prisma/migration          |
| `bill_tabs(session_id, id)`                                                 | Đích composite FK tab cùng phiên        | Unique trong Prisma/migration          |
| `bill_tabs(restaurant_id, id)`                                              | Đích composite FK theo quán             | Unique trong Prisma/migration          |
| `payment_qrs(tab_id) WHERE invalidated_at IS NULL`                          | Mỗi tab một QR còn hiệu lực             | Partial unique trong SQL migration     |
| `order_item_options(order_item_id, option_id)`                              | Tránh trùng tuỳ chọn trong một dòng     | Unique trong Prisma schema             |
| `payment_qrs(tab_id, version)`                                              | Version QR không trùng trong tab        | Unique trong Prisma schema             |
| `payment_qrs.transfer_code`                                                 | Mã `SQ` không trùng giữa các QR         | Unique trong Prisma/migration          |
| `payment_qrs(restaurant_id, id)`                                            | Đích composite FK cùng quán             | Unique trong Prisma/migration          |
| `payments(tab_id)`                                                          | Mỗi tab tối đa một khoản thanh toán     | Unique trong Prisma schema             |
| `payments.sepay_transaction_id`                                             | Một giao dịch sinh tối đa một khoản thu | Unique nullable trong Prisma/migration |
| `sepay_transactions.provider_transaction_id`                                | Chống trùng webhook theo `id` SePay     | Unique trong Prisma/migration          |
| `sepay_transactions(restaurant_id, id)`                                     | Đích composite FK cùng quán             | Unique trong Prisma/migration          |
| `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`                       | Một ca mở mỗi quán                      | Partial unique trong SQL migration     |
| `order_batches(session_id, idempotency_key)`                                | Chống gửi trùng                         | Unique trong Prisma schema             |
| Tên danh mục/món/tuỳ chọn không unique ở DB; service kiểm tra trùng nếu cần | Tránh vướng bản ghi ẩn/ngừng            | Quyết định chủ động defer              |

## 3. FK và on delete

- Brief rev2 chọn `RESTRICT`; DDL đã materialize trong migration init với FK `onDelete: Restrict`, `onUpdate: Restrict`.
- Không dùng `CASCADE` cho dữ liệu lịch sử (`order_item_options`, `order_item_status_history`, `audit_logs`).
- Các bảng one-to-one dùng PK = FK; xoá quán sẽ bị chặn bởi `RESTRICT`.
- Đã dùng composite FK `(restaurant_id, id)` cho `sepay_transactions` → `payment_qrs`, `payments` → `sepay_transactions` và `(session_id, tab_id)` cho `order_items`/`payments`/`payment_qrs`/`service_requests` → `bill_tabs`; các quan hệ còn lại vẫn dùng single-column FK + service scoping (D-025, D-042, D-047).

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

Đã chạy migration/seed và integration test tenant skeleton trên Neon `seatly_db` ngày 2026-12-16. Cập nhật 2026-12-27: các flow M1–M5, SePay reconciliation, đối soát, ca thu ngân, thay đổi tài khoản nhân viên và mô hình nhiều tab (`20261227000000_add_bill_tabs`) đã có code/e2e kiểm chứng ở các điểm chính; migration `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar` và `20261227000000_add_bill_tabs` đã bổ sung các CHECK/unique/FK nêu trên và được áp dụng trên Neon `seatly_db`. Kiểm thử âm từng CHECK constraint vật lý đầy đủ vẫn chưa chạy.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Câu hỏi mở](./schema-open-questions.md)
