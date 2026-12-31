---
title: Schema nhóm dịch vụ, thanh toán và audit
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema nhóm dịch vụ, thanh toán và audit

> TL;DR: Bốn nhóm bảng cho yêu cầu từ khách, khoản thanh toán của tab, QR VietQR có version và nhật ký thay đổi. Từ `D-047`, hóa đơn/QR/mã chuyển khoản/khoản thu tính theo tab thanh toán (`bill_tabs`): mỗi tab tối đa một khoản thanh toán và một QR còn hiệu lực; `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab. Giao dịch SePay và ca thu ngân nằm ở [schema đối soát SePay và ca thu ngân](./schema-sepay-and-shifts.md).

`apps/api/prisma/schema.prisma` và 6 migration SQL là nguồn cấu trúc hiện tại; đối chiếu code và `BR-*` ngày 2027-01-01. `20261220000000_add_payment_qr_transfer_reported_at` thêm mốc báo chuyển; `20261221000000_sepay_reconciliation` thêm nguồn xác nhận/liên kết SePay trên `payments` và mã `SQ` trên `payment_qrs`; `20261227000000_add_bill_tabs` chuyển phạm vi thanh toán/QR/yêu cầu sang tab. Trạng thái vận hành bên ngoài (migration đã chạy trên Neon/staging/production, webhook SePay thật) không kiểm chứng lại trong file này.

## 1. `service_requests`

Yêu cầu gọi nhân viên (theo phiên) hoặc yêu cầu thanh toán (theo tab) của khách.

| Cột                             | Kiểu                   | Null  | Default             | Ghi chú                                                                 |
| ------------------------------- | ---------------------- | ----- | ------------------- | ----------------------------------------------------------------------- |
| `id`                            | `uuid`                 | Không | `gen_random_uuid()` | Khóa chính                                                              |
| `restaurant_id`                 | `uuid`                 | Không | —                   | FK `restaurants.id`                                                     |
| `session_id`                    | `uuid`                 | Không | —                   | FK `sessions.id`                                                        |
| `tab_id`                        | `uuid`                 | Có    | `NULL`              | FK `bill_tabs.id`; `NULL` cho `CALL_STAFF`, bắt buộc cho `REQUEST_BILL` |
| `type`                          | `ServiceRequestType`   | Không | —                   | `CALL_STAFF`, `REQUEST_BILL`                                            |
| `status`                        | `ServiceRequestStatus` | Không | `PENDING`           | `PENDING`, `ACKNOWLEDGED`, `DONE`, `CANCELLED`                          |
| `created_at`                    | `timestamptz(3)`       | Không | `now()`             | Thời điểm khách tạo                                                     |
| `acknowledged_at`               | `timestamptz(3)`       | Có    | `NULL`              | Thời điểm nhân viên nhận                                                |
| `closed_at`                     | `timestamptz(3)`       | Có    | `NULL`              | Thời điểm xong hoặc huỷ                                                 |
| `acknowledged_by_membership_id` | `uuid`                 | Có    | `NULL`              | FK `memberships.id`, ai nhận                                            |
| `closed_by_membership_id`       | `uuid`                 | Có    | `NULL`              | FK `memberships.id`, ai đóng                                            |
| `updated_at`                    | `timestamptz(3)`       | Không | `now()`             | Thời điểm cập nhật                                                      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `tab_id`, `acknowledged_by_membership_id`, `closed_by_membership_id`.
- FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)` khi có tab.
- CHECK `service_requests_tab_scope_check`: `CALL_STAFF` có `tab_id IS NULL`; `REQUEST_BILL` có `tab_id IS NOT NULL`.
- Partial unique `service_requests_one_open_call_staff_per_session` trên `(session_id) WHERE type = 'CALL_STAFF' AND status IN ('PENDING', 'ACKNOWLEDGED')`.
- Partial unique `service_requests_one_open_request_bill_per_tab` trên `(tab_id) WHERE type = 'REQUEST_BILL' AND status IN ('PENDING', 'ACKNOWLEDGED')`.
- Index `(restaurant_id, status, created_at)`, `(session_id, type, status)`, `(tab_id, type, status)`.

**Quy tắc và khoảng trống**

- `CALL_STAFF` thuộc phiên; `REQUEST_BILL` thuộc tab thanh toán (BR-055, BR-125).
- `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED` (BR-056).
- Mỗi phiên tối đa một `CALL_STAFF` mở; mỗi tab tối đa một `REQUEST_BILL` mở; bấm lại khi đang chờ không tạo bản ghi mới (BR-057).
- Khách của một tab thấy `CALL_STAFF` của phiên và `REQUEST_BILL` của riêng tab mình; đóng tab hủy `REQUEST_BILL` còn mở của tab, đóng phiên hủy các yêu cầu còn mở của phiên (BR-125).
- Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng (BR-058).
- Không có chat hoặc ghi chú tự do; chỉ ghi thời điểm tạo, nhận, xong để đo phản hồi (BR-059).
- Không có lý do huỷ theo D-033 (`service_requests` không có `cancelled_reason`); nếu sau này báo cáo cần, thêm cột hoặc ghi audit theo quyết định mới.
- `closed_at` dùng cho cả `DONE` và `CANCELLED`; service đảm bảo có giá trị khi trạng thái cuối.

## 2. `payments`

Khoản thanh toán duy nhất của một tab thanh toán. Giữ `session_id` để báo cáo/ledger/đối soát hiện tại không đổi cách cộng doanh thu; composite FK `(session_id, tab_id)` bảo đảm tab cùng phiên.

| Cột                          | Kiểu                        | Null  | Default             | Ghi chú                                                            |
| ---------------------------- | --------------------------- | ----- | ------------------- | ------------------------------------------------------------------ |
| `id`                         | `uuid`                      | Không | `gen_random_uuid()` | Khóa chính                                                         |
| `restaurant_id`              | `uuid`                      | Không | —                   | FK `restaurants.id`                                                |
| `session_id`                 | `uuid`                      | Không | —                   | FK `sessions.id`; không còn unique theo phiên                      |
| `tab_id`                     | `uuid`                      | Không | —                   | Unique; FK `bill_tabs.id`; mỗi tab tối đa một khoản thu            |
| `method`                     | `PaymentMethod`             | Không | —                   | `CASH`, `VIETQR`                                                   |
| `amount_due_vnd`             | `integer`                   | Không | —                   | Số phải thu                                                        |
| `amount_received_vnd`        | `integer`                   | Không | —                   | Số thực nhận                                                       |
| `reconciliation`             | `ReconciliationStatus`      | Không | —                   | `EXACT`, `UNDERPAID`, `OVERPAID`                                   |
| `reconciliation_note`        | `varchar(200)`              | Có    | `NULL`              | Bắt buộc khi thiếu/thừa, `NULL` khi đủ                             |
| `confirmed_at`               | `timestamptz(3)`            | Không | `now()`             | Thời điểm xác nhận                                                 |
| `confirmed_by_membership_id` | `uuid`                      | Có    | `NULL`              | FK `memberships.id`; bắt buộc khi nguồn `MANUAL`, null khi `SEPAY` |
| `confirmation_source`        | `PaymentConfirmationSource` | Không | `MANUAL`            | `MANUAL`/`SEPAY` (migration `20261221000000_sepay_reconciliation`) |
| `sepay_transaction_id`       | `uuid`                      | Có    | `NULL`              | Unique; FK ghép quán tới `sepay_transactions(restaurant_id, id)`   |

**Khóa và index**

- PK `id`; unique `tab_id`; unique `sepay_transaction_id`; FK `restaurant_id`, `session_id`, `tab_id`, `confirmed_by_membership_id`; composite FK `(session_id, tab_id)` → `bill_tabs(session_id, id)` và `(restaurant_id, sepay_transaction_id)` → `sepay_transactions(restaurant_id, id)`.
- Index `(restaurant_id, confirmed_at)` cho báo cáo doanh thu theo ngày; `(restaurant_id, reconciliation)` cho báo cáo tách thiếu/thừa.

**Check đã triển khai**

- `payments_amounts`: `amount_due_vnd >= 0 AND amount_received_vnd >= 0`.
- `payments_reconciliation_check`: `EXACT` ⇔ hai số tiền bằng nhau; `UNDERPAID` ⇔ nhỏ hơn; `OVERPAID` ⇔ lớn hơn.
- `payments_reconciliation_note_check`: `EXACT` phải `NULL`; thiếu/thừa phải non-blank.
- `payments_confirmation_source_check`: nhánh `MANUAL` yêu cầu `confirmed_by_membership_id` và tiền mặt không gắn giao dịch; nhánh `SEPAY` yêu cầu `sepay_transaction_id`, `VIETQR`, `EXACT`, `amount_due_vnd > 0`, `amount_received_vnd = amount_due_vnd` và không có người xác nhận.

**Quy tắc và khoảng trống**

- Mỗi tab có tối đa một khoản thanh toán (BR-067); unique `tab_id` là ràng buộc cuối cùng.
- Chỉ Owner/Employee xác nhận thủ công; Kitchen không có quyền (BR-068). Nguồn tự động `SEPAY` tạo payment với `confirmed_by_membership_id = null` theo `BR-104`–`BR-112`.
- Nhân viên nhập số thực nhận; thiếu gắn `UNDERPAID`, thừa gắn `OVERPAID`, cả hai phải có lý do trong `reconciliation_note`; `EXACT` để `NULL`; không có luồng hoàn tiền (BR-069, D-029).
- Xác nhận thanh toán đóng tab; tab đã đóng không nhận thêm món, QR hay chuyển món. Phiên chỉ đóng khi mọi tab đã đóng (BR-070, BR-123, D-047). Khi `Owner` chọn `APPLY` giao dịch `REVIEW`, khoản thu lưu nguồn `MANUAL` và liên kết đúng giao dịch đã đối chiếu.
- Khách bỏ về: đóng tab với lý do không thanh toán; bill tab vẫn ghi đủ món; báo cáo tách khoản này theo tab (BR-071, BR-126).
- Doanh thu ghi nhận tại `confirmed_at` theo số thực nhận; ngày tính theo `Asia/Ho_Chi_Minh` (BR-073, D-019). Khoản đang chờ `WAITING_SERVICE`/`REVIEW` chưa phải doanh thu; báo cáo và ca thu ngân vẫn cộng theo từng `Payment`.
- `amount_due_vnd` là snapshot của bill tại thời điểm đóng; service/billVersion và `bill_fingerprint` đảm bảo không tính lại từ `menu_items` sau này.

## 3. `payment_qrs`

QR VietQR sinh cho một tab thanh toán, có version và thời điểm vô hiệu.

| Cột                    | Kiểu             | Null  | Default             | Ghi chú                                                   |
| ---------------------- | ---------------- | ----- | ------------------- | --------------------------------------------------------- |
| `id`                   | `uuid`           | Không | `gen_random_uuid()` | Khóa chính                                                |
| `restaurant_id`        | `uuid`           | Không | —                   | FK `restaurants.id`                                       |
| `session_id`           | `uuid`           | Không | —                   | FK `sessions.id`                                          |
| `tab_id`               | `uuid`           | Không | —                   | FK `bill_tabs.id`; mỗi tab có QR riêng                    |
| `version`              | `integer`        | Không | `1`                 | Tăng khi sinh lại QR                                      |
| `amount_vnd`           | `integer`        | Không | —                   | Số tiền trên QR                                           |
| `payload`              | `text`           | Không | —                   | Chuỗi QR đã sinh                                          |
| `created_at`           | `timestamptz(3)` | Không | `now()`             | Thời điểm sinh                                            |
| `invalidated_at`       | `timestamptz(3)` | Có    | `NULL`              | Có giá trị là QR cũ                                       |
| `transfer_reported_at` | `timestamptz(3)` | Có    | `NULL`              | migration 2026-12-20 lưu thời điểm khách báo chuyển khoản |
| `transfer_code`        | `varchar(14)`    | Có    | `NULL`              | Mã `^SQ[0-9A-F]{12}$`, unique toàn cục; migration SePay   |
| `bill_fingerprint`     | `varchar(64)`    | Có    | `NULL`              | SHA-256 nội dung tiền của bill dùng đối soát tự động      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `tab_id`; composite FK `(session_id, tab_id)` → `bill_tabs(session_id, id)`; unique `transfer_code`; unique `(tab_id, version)`; unique `(restaurant_id, id)` làm đích composite FK cho `sepay_transactions`.
- Index `(tab_id, invalidated_at)`; partial unique `payment_qrs_one_active` trên `(tab_id) WHERE invalidated_at IS NULL` để mỗi tab chỉ có một QR còn hiệu lực.
- CHECK `payment_qrs_version_positive`: `version >= 1 AND amount_vnd > 0`; CHECK `payment_qrs_transfer_identity_check`: `transfer_code` và `bill_fingerprint` cùng null hoặc cùng có giá trị đúng format.

**Quy tắc và khoảng trống**

- VietQR dùng tài khoản của quán, số phải thu và `transfer_code` (`SQ`) của từng phiên bản QR; khách báo đã chuyển, nhân viên kiểm tra tiền về rồi xác nhận (`BR-072`, `BR-122`).
- Mỗi phiên bản QR mới luôn có `transfer_code` `SQ` riêng và `bill_fingerprint` của tab để đối chiếu tự động, không phụ thuộc việc bật SePay. QR legacy để trống cặp cột này và dùng `payment_reference` (`SL`) của tab làm tham chiếu/fallback. Chi tiết đối soát giao dịch ngân hàng ở [schema đối soát SePay và ca thu ngân](./schema-sepay-and-shifts.md).
- Nhân viên cấp QR theo tab; khách xem tại màn hình đơn của tab. Khi hóa đơn tab đổi (tạo/hủy/từ chối/chuyển món), chỉ QR của tab bị ảnh hưởng mất hiệu lực và giao dịch `WAITING_SERVICE` của tab đó chuyển `REVIEW`. Nếu khách đã báo chuyển hoặc có giao dịch SePay đang chờ, giữ thông báo/giao dịch để đối chiếu trước khi cấp lại (`OQ-11`, `BR-105`–`BR-109`).
- `payload` là snapshot; không cần join `restaurant_payment_accounts` khi hiển thị lại QR cũ.
- Chưa có `expires_at`; QR chỉ dựa vào `invalidated_at` và versioning (chưa làm TTL QR).
- `bill_tabs.payment_reference` theo `^SL[0-9A-F]{12}$` (`OQ-DB-09`, chuyển từ `sessions`); `payment_qrs.transfer_code` theo `^SQ[0-9A-F]{12}$`. Khách báo chuyển lưu `transfer_reported_at` (idempotent).

## 4. `audit_logs`

Nhật ký thay đổi cấu hình, món, bàn, tuỳ chọn, nhân viên và tài khoản nhận tiền.

| Cột                   | Kiểu              | Null  | Default             | Ghi chú                                          |
| --------------------- | ----------------- | ----- | ------------------- | ------------------------------------------------ |
| `id`                  | `uuid`            | Không | `gen_random_uuid()` | Khóa chính                                       |
| `restaurant_id`       | `uuid`            | Không | —                   | FK `restaurants.id`                              |
| `actor_membership_id` | `uuid`            | Không | —                   | FK `memberships.id`                              |
| `actor_role`          | `StaffRole`       | Không | —                   | Snapshot vai trò tại thời điểm ghi               |
| `entity_type`         | `AuditEntityType` | Không | —                   | Loại đối tượng bị đổi                            |
| `entity_id`           | `uuid`            | Không | —                   | ID đối tượng                                     |
| `action`              | `AuditAction`     | Không | —                   | `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR` |
| `old_values`          | `jsonb`           | Có    | `NULL`              | Giá trị trước khi đổi                            |
| `new_values`          | `jsonb`           | Có    | `NULL`              | Giá trị sau; `null` khi xoá tuỳ chọn             |
| `occurred_at`         | `timestamptz(3)`  | Không | `now()`             | Thời điểm                                        |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `actor_membership_id`.
- Index `(restaurant_id, occurred_at)` cho tra cứu theo quán và thời gian; `(entity_type, entity_id, occurred_at)` cho lịch sử một đối tượng.

**Quy tắc và khoảng trống**

- Mọi thay đổi món và bàn ghi ai, lúc nào, giá trị trước và sau (BR-082).
- `AuditEntityType` gồm settings, payment account, membership, bàn, danh mục, món, tuỳ chọn. Code hiện ghi audit cho `MENU_ITEM`, `MENU_OPTION`, `DINING_TABLE` (trong cùng transaction) và `MEMBERSHIP` (tạo/sửa vai trò, trạng thái, mật khẩu, avatar; bổ sung từ `PR #32`); chưa có luồng ghi cho `RESTAURANT_SETTINGS`, `RESTAURANT_PAYMENT_ACCOUNT`, `MENU_CATEGORY`.
- `AuditAction` có `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR`; code hiện dùng `CREATE`, `UPDATE`, `STATUS_CHANGE`. API `GET /audit-logs` chỉ Owner xem.
- Các thay đổi phiên/đơn/thanh toán vẫn ngoài phạm vi audit tối thiểu; muốn truy vết thì mở rộng enum hoặc dùng bảng lịch sử riêng.
- `actor_membership_id` not null nên không ghi được thao tác của Guest hoặc system; nếu cần, thêm `actor_type` hoặc cho phép null.
- `action` chưa có `DELETE` vì không xoá cứng; nếu có ngoại lệ, bổ sung.
- Audit là append-only; không update/delete.

## Tổng hợp khoảng trống của nhóm

- Đã có: `payments.reconciliation_note` và CHECK nguồn/trạng thái; `payment_qrs` unique version, partial unique QR còn hiệu lực, `transfer_reported_at`, `transfer_code`, `bill_fingerprint`; `audit_logs.old_values`/`new_values` và ghi cho món/tuỳ chọn/bàn/nhân viên; `service_requests` người nhận/đóng, `updated_at`, `tab_id`; composite FK ghép quán/cùng phiên cho `payments`/`payment_qrs` và tab.
- Còn lại: `audit_logs` chưa phủ phiên/đơn/thanh toán; `service_requests` không có lý do huỷ (D-033); `payment_qrs` không có TTL; FK đơn cột cũ không chặn chéo tenant nên service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Phiên phục vụ](./schema-sessions.md)
- [Đối soát SePay và ca thu ngân](./schema-sepay-and-shifts.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
