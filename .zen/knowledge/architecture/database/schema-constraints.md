---
title: Check, unique và FK
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Check, unique và FK

> TL;DR: CHECK, unique/partial unique và composite FK của schema hiện tại nằm trong 6 migration SQL; Prisma schema chỉ biểu diễn một phần. `payment_reference` (`SL`) thuộc `bill_tabs`; mỗi phiên bản QR có `transfer_code` (`SQ`); các bảng tab dùng composite FK cùng phiên. `last_verified` 2027-01-01 chỉ đối chiếu schema/migration trong repo; trạng thái vận hành (migration trên Neon/staging/production, e2e) giữ snapshot 2026-12-27, chưa kiểm chứng lại.

## 1. Check constraints

### 1.1. Đã chốt

Hai check chốt từ thiết kế rev2, nay nằm trong migration:

- `restaurant_settings_session_warning_range`: `session_warning_minutes BETWEEN 1 AND 1440`.
- `bill_tabs_payment_reference_length`: `char_length(payment_reference) BETWEEN 6 AND 20`.

### 1.2. Đã chốt đưa vào migration SQL

Gồm `20261216000000_init` và `20261227000000_add_bill_tabs` (trừ 3 check ở mục 1.1 và 1.3). Ký hiệu `=>` nghĩa là "thì/buộc".

| Bảng                        | Constraint                               | Điều kiện                                                                                                                                                                                                     |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                     | `users_email_normalized`                 | `email = lower(btrim(email))`                                                                                                                                                                                 |
| `restaurant_settings`       | `restaurant_settings_ranges`             | `kitchen_capacity >= 1 AND kitchen_buffer_minutes >= 0 AND crowded_item_threshold >= 1 AND crowded_wait_minutes >= 1`                                                                                         |
| `restaurant_limits`         | `restaurant_limits_positive`             | `max_tables > 0 AND max_menu_items > 0 AND max_staff > 0`                                                                                                                                                     |
| `dining_tables`             | `dining_tables_capacity_positive`        | `capacity IS NULL OR capacity > 0`                                                                                                                                                                            |
| `menu_items`                | `menu_items_values`                      | `price_vnd >= 0 AND prep_minutes > 0`                                                                                                                                                                         |
| `menu_options`              | `menu_options_sort_order`                | `sort_order >= 0`                                                                                                                                                                                             |
| `sessions`                  | `sessions_opened_actor_check`            | `GUEST` => `opened_by_membership_id` null; `OWNER`/`EMPLOYEE` => không null                                                                                                                                   |
| `sessions`                  | `sessions_closed_state_check`            | `OPEN` => các cột đóng đều null. `CLOSED` => `closed_at`, `close_reason`, `close_source` có giá trị; `MANUAL` cần người đóng; `SEPAY` để trống người đóng và chỉ `PAYMENT_CONFIRMED`                          |
| `sessions`                  | `sessions_voided_note_check`             | `close_reason <> 'VOIDED'` hoặc `close_note` non-blank                                                                                                                                                        |
| `session_table_moves`       | `session_table_moves_distinct_tables`    | `from_table_id <> to_table_id`                                                                                                                                                                                |
| `order_items`               | `order_items_values`                     | `quantity > 0 AND unit_price_vnd >= 0 AND prep_minutes > 0`                                                                                                                                                   |
| `order_item_options`        | `order_item_options_sort_order`          | `sort_order >= 0`                                                                                                                                                                                             |
| `order_item_status_history` | `order_item_status_history_actor_check`  | `GUEST` => `actor_membership_id` null; `OWNER`/`EMPLOYEE`/`KITCHEN` => không null                                                                                                                             |
| `order_item_status_history` | `order_item_status_history_reason_check` | `REJECTED`/`CANCELLED` bởi actor khác `GUEST` => `note` non-blank                                                                                                                                             |
| `payments`                  | `payments_amounts`                       | `amount_due_vnd >= 0 AND amount_received_vnd >= 0`                                                                                                                                                            |
| `payments`                  | `payments_reconciliation_check`          | `EXACT` = bằng nhau; `UNDERPAID` = nhỏ hơn; `OVERPAID` = lớn hơn                                                                                                                                              |
| `payments`                  | `payments_reconciliation_note_check`     | `EXACT` => `reconciliation_note` null; `UNDERPAID`/`OVERPAID` => non-blank                                                                                                                                    |
| `payment_qrs`               | `payment_qrs_version_positive`           | `version >= 1 AND amount_vnd > 0`                                                                                                                                                                             |
| `refresh_tokens`            | `refresh_tokens_replacement_check`       | `replaced_by_token_id` null hoặc (`revoked_at` không null và `replaced_by_token_id <> id`)                                                                                                                    |
| `bill_tabs`                 | `bill_tabs_number_positive`              | `number > 0`                                                                                                                                                                                                  |
| `bill_tabs`                 | `bill_tabs_label_check`                  | `char_length(btrim(label)) BETWEEN 1 AND 50`                                                                                                                                                                  |
| `bill_tabs`                 | `bill_tabs_payment_reference_format`     | `payment_reference ~ '^SL[0-9A-F]{12}$'`                                                                                                                                                                      |
| `bill_tabs`                 | `bill_tabs_opened_actor_check`           | `GUEST` => `opened_by_membership_id` null; `OWNER`/`EMPLOYEE` => không null                                                                                                                                   |
| `bill_tabs`                 | `bill_tabs_closed_state_check`           | Cùng quy tắc `sessions_closed_state_check`: `OPEN` => cột đóng null; `CLOSED` => `closed_at`, `close_reason`, `close_source`; `MANUAL` cần người đóng; `SEPAY` để trống người đóng và chỉ `PAYMENT_CONFIRMED` |
| `bill_tabs`                 | `bill_tabs_voided_note_check`            | `close_reason <> 'VOIDED'` hoặc `close_note` non-blank                                                                                                                                                        |
| `order_item_tab_moves`      | `order_item_tab_moves_distinct_tabs`     | `from_tab_id <> to_tab_id`                                                                                                                                                                                    |
| `service_requests`          | `service_requests_tab_scope_check`       | `CALL_STAFF` => `tab_id` null; `REQUEST_BILL` => `tab_id` không null                                                                                                                                          |

### 1.2.1. Check bổ sung cho SePay, ca thu ngân và avatar

Gồm `20261221000000_sepay_reconciliation` và `20261221010000_add_cashier_shifts`; migration avatar chỉ thêm cột `users.avatar_url`.

| Bảng                 | Constraint                                | Điều kiện                                                                                                                                                                                                                                                                                                     |
| -------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payment_qrs`        | `payment_qrs_transfer_identity_check`     | `transfer_code` và `bill_fingerprint` cùng null, hoặc cùng có giá trị với `transfer_code ~ '^SQ[0-9A-F]{12}$'` và `bill_fingerprint ~ '^[0-9a-f]{64}$'`                                                                                                                                                       |
| `payments`           | `payments_confirmation_source_check`      | `MANUAL` => có người xác nhận và nếu `method = 'CASH'` thì `sepay_transaction_id` null; `SEPAY` => không có người xác nhận, có `sepay_transaction_id`, `method = 'VIETQR'`, `reconciliation = 'EXACT'`, `amount_due_vnd > 0` và `amount_received_vnd = amount_due_vnd`                                        |
| `sepay_transactions` | `sepay_transactions_amount_positive`      | `amount_vnd > 0`                                                                                                                                                                                                                                                                                              |
| `sepay_transactions` | `sepay_transactions_transfer_code_format` | `transfer_code` null hoặc khớp `^SQ[0-9A-F]{12}$`                                                                                                                                                                                                                                                             |
| `sepay_transactions` | `sepay_transactions_state_check`          | `WAITING_SERVICE` => có `payment_qr_id`, `waiting_started_at`, các cột resolve đều null; `REVIEW` => các cột resolve đều null; `APPLIED` => có `payment_qr_id`, `resolved_at`, người xử lý và lý do cùng null hoặc cùng có (lý do non-blank); `DISMISSED` => có `resolved_at`, người xử lý và lý do non-blank |
| `cashier_shifts`     | `cashier_shifts_opening_cash_nonnegative` | `opening_cash_vnd >= 0`                                                                                                                                                                                                                                                                                       |
| `cashier_shifts`     | `cashier_shifts_counted_cash_nonnegative` | `counted_cash_vnd` null hoặc `>= 0`                                                                                                                                                                                                                                                                           |
| `cashier_shifts`     | `cashier_shifts_totals_nonnegative`       | Doanh thu tiền mặt/chuyển khoản/tổng, tiền mặt dự kiến và `payment_count` đều `>= 0`                                                                                                                                                                                                                          |
| `cashier_shifts`     | `cashier_shifts_totals_match`             | `total_revenue_vnd = cash_revenue_vnd + transfer_revenue_vnd` và `expected_cash_vnd = opening_cash_vnd + cash_revenue_vnd`                                                                                                                                                                                    |
| `cashier_shifts`     | `cashier_shifts_state_check`              | `OPEN` => `closed_at`, `closed_by_membership_id`, `counted_cash_vnd`, `cash_difference_vnd`, `difference_reason` null; `CLOSED` => các cột đóng/kiểm đếm/chênh lệch có giá trị, `cash_difference_vnd = counted_cash_vnd - expected_cash_vnd`; chênh lệch `0` => không có lý do, khác `0` => lý do non-blank   |

### 1.3. Check lịch sử trạng thái

`order_item_status_history_changed`: `from_status IS NULL OR from_status <> to_status`.

CHECK này chỉ chặn chuyển trạng thái trùng. Bảng chuyển trạng thái hợp lệ enforce ở service; muốn enforce ở DB cần bảng `allowed_transitions` hoặc trigger.

### 1.4. Check nhất quán phiên, tab và thanh toán

Hệ quả chính của các CHECK ở mục 1.2/1.2.1:

- `bill_tabs`/`sessions` đóng thì `closed_at`, `close_reason`, `close_source` phải có giá trị; nguồn `MANUAL` cần người đóng; nguồn `SEPAY` để trống người đóng và chỉ áp dụng cho `PAYMENT_CONFIRMED`; `VOIDED` cần `close_note`.
- `payments.reconciliation` khớp `amount_due_vnd`/`amount_received_vnd`; `UNDERPAID`/`OVERPAID` cần `reconciliation_note` non-blank; `EXACT` để `NULL`.
- `payments.confirmation_source = 'SEPAY'` buộc `VIETQR`, `EXACT`, có `sepay_transaction_id` và không có người xác nhận.
- `payments.amount_due_vnd` là snapshot bill của tab tại thời điểm đóng tab, không tính lại sau; khớp bill do service/transaction bảo đảm, không có CHECK liên bảng.
- "Phiên chỉ đóng khi mọi tab đóng" do service/transaction bảo đảm; "mỗi tab tối đa một payment" do unique `payments.tab_id`.

## 2. Unique hiện có (cập nhật theo `D-047`)

| Ràng buộc                                                                                          | Lý do                                    | Cách enforce                           |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------- |
| `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`                            | Một Owner active một quán                | Partial unique trong SQL migration     |
| `dining_tables(restaurant_id, lower(btrim(name))) WHERE status = 'ACTIVE'`                         | Tránh trùng tên bàn đang hoạt động       | Partial unique trong SQL migration     |
| `sessions(table_id) WHERE status = 'OPEN'`                                                         | Một phiên mở mỗi bàn                     | Partial unique trong SQL migration     |
| `service_requests(session_id) WHERE type = 'CALL_STAFF' AND status IN ('PENDING', 'ACKNOWLEDGED')` | Một `CALL_STAFF` mở mỗi phiên            | Partial unique trong SQL migration     |
| `service_requests(tab_id) WHERE type = 'REQUEST_BILL' AND status IN ('PENDING', 'ACKNOWLEDGED')`   | Một `REQUEST_BILL` mở mỗi tab            | Partial unique trong SQL migration     |
| `bill_tabs.payment_reference`                                                                      | Mã tham chiếu của tab không trùng        | Unique trong Prisma/migration          |
| `bill_tabs(session_id, number)`                                                                    | Số thứ tự tab duy nhất trong phiên       | Unique trong Prisma/migration          |
| `bill_tabs(session_id, id)`                                                                        | Đích composite FK tab cùng phiên         | Unique trong Prisma/migration          |
| `bill_tabs(restaurant_id, id)`                                                                     | Unique composite theo quán (dự phòng FK) | Unique trong Prisma/migration          |
| `payment_qrs(tab_id) WHERE invalidated_at IS NULL`                                                 | Mỗi tab một QR còn hiệu lực              | Partial unique trong SQL migration     |
| `payment_qrs(tab_id, version)`                                                                     | Version QR không trùng trong tab         | Unique trong Prisma/migration          |
| `payment_qrs.transfer_code`                                                                        | Mã `SQ` không trùng giữa các QR          | Unique trong Prisma/migration          |
| `payment_qrs(restaurant_id, id)`                                                                   | Đích composite FK cùng quán              | Unique trong Prisma/migration          |
| `payments(tab_id)`                                                                                 | Mỗi tab tối đa một khoản thanh toán      | Unique trong Prisma/migration          |
| `payments.sepay_transaction_id`                                                                    | Một giao dịch sinh tối đa một khoản thu  | Unique nullable trong Prisma/migration |
| `sepay_transactions.provider_transaction_id`                                                       | Chống trùng webhook theo `id` SePay      | Unique trong Prisma/migration          |
| `sepay_transactions(restaurant_id, id)`                                                            | Đích composite FK cùng quán              | Unique trong Prisma/migration          |
| `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`                                              | Một ca mở mỗi quán                       | Partial unique trong SQL migration     |
| `order_batches(session_id, idempotency_key)`                                                       | Chống gửi trùng                          | Unique trong Prisma/migration          |
| `order_item_options(order_item_id, option_id)`                                                     | Tránh trùng tuỳ chọn trong một dòng      | Unique trong Prisma/migration          |

- Migration `20261227000000_add_bill_tabs` bỏ các unique/partial unique theo phiên (`payments_session_id_key`, `payment_qrs_session_version_key`, `payment_qrs_one_active` cũ, `service_requests_one_open_per_type`, `sessions_payment_reference_key`), đồng thời bỏ cột `sessions.payment_reference` và 2 CHECK `sessions_payment_reference_length`/`sessions_payment_reference_format`; thay bằng unique theo tab/phiên nêu trên.
- Unique cấp cột khác (`users.email`, `refresh_tokens.token_hash`, `refresh_tokens.replaced_by_token_id`, `memberships.user_id`, `dining_tables.qr_token`) và index đầy đủ ở [schema-keys-indexes.md](./schema-keys-indexes.md).
- Tên danh mục/món/tuỳ chọn không unique ở DB; service kiểm tra trùng nếu cần (chủ động defer để tránh vướng bản ghi ẩn/ngừng).

## 3. FK và on delete

- Mọi FK dùng `ON DELETE RESTRICT` và `ON UPDATE RESTRICT`; không dùng `CASCADE` cho dữ liệu lịch sử (`order_item_options`, `order_item_status_history`, `audit_logs`).
- Ba bảng one-to-one (`restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts`) dùng PK = FK `restaurant_id`; xoá quán bị chặn bởi `RESTRICT`.
- Composite FK:
  - `order_items(session_id, tab_id)`, `payments(session_id, tab_id)`, `payment_qrs(session_id, tab_id)`, `service_requests(session_id, tab_id)` → `bill_tabs(session_id, id)`: tab phải thuộc đúng phiên. Các bảng này cũng có FK đơn `tab_id` → `bill_tabs(id)` và `session_id` → `sessions(id)`; `service_requests.tab_id` nullable nên FK composite bỏ qua khi null (`CALL_STAFF`).
  - `sepay_transactions(restaurant_id, payment_qr_id)` → `payment_qrs(restaurant_id, id)`.
  - `payments(restaurant_id, sepay_transaction_id)` → `sepay_transactions(restaurant_id, id)`.
- Quan hệ còn lại dùng single-column FK + service scoping (`D-025`, `D-042`, `D-047`).

## 4. Khoảng trống đã xử lý khi materialize

1. [x] Thêm `order_items.created_at` và `updated_at`.
2. [x] Thêm `sessions.opened_at`, `opened_by_membership_id`, `closed_by_membership_id`, `close_note` (và `close_source` ở migration SePay).
3. [x] Thêm `order_item_status_history.note` và actor membership.
4. [x] Gộp lý do thiếu/thừa vào `payments.reconciliation_note`; thêm `confirmed_by_membership_id` (nullable với nguồn `SEPAY`).
5. [x] Thêm `audit_logs.old_values`/`new_values` JSONB nullable.
6. [x] Thêm `menu_options.sort_order` và `order_item_options.sort_order`.
7. [x] Thêm unique `order_batches(session_id, idempotency_key)`.
8. [x] Thêm `users.password_hash`; chốt refresh token TTL/rotation/`replaced_by_token_id`.
9. [x] Chốt default cho `id`, `created_at`, `updated_at`, `status`, settings/limits.
10. [x] Chốt các unique/partial unique ở mục 2 và CHECK trong migration SQL.

Snapshot vận hành (chưa kiểm chứng lại ngày 2027-01-01): ngày 2026-12-16 đã chạy migration/seed và integration test tenant skeleton trên Neon `seatly_db`; init apply qua Neon MCP transaction + `prisma migrate resolve --applied 20261216000000_init`, migration `transfer_reported_at` apply qua `prisma migrate deploy`. Ngày 2026-12-27 ghi nhận `20261227000000_add_bill_tabs` đã apply trên Neon `seatly_db` (chưa ghi nhận deploy staging/production), còn `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts` và `20261221020000_add_user_avatar` đã apply trên dev/staging/production theo tài liệu triển khai; `prisma migrate status` xác nhận schema up to date. Các luồng tính năng mở rộng, SePay, đối soát, ca thu ngân, tài khoản nhân viên và mô hình nhiều tab đã có code/e2e kiểm chứng ở các điểm chính; kiểm thử âm từng CHECK vật lý đầy đủ vẫn chưa chạy.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quan hệ](./schema-relationships.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Câu hỏi mở](./schema-open-questions.md)
