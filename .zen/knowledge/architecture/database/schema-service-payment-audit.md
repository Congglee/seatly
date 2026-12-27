---
title: Schema nhóm dịch vụ, thanh toán và audit
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Schema nhóm dịch vụ, thanh toán và audit

> TL;DR: Sáu nhóm bảng cho yêu cầu từ khách, khoản thanh toán của tab, QR VietQR có version, giao dịch SePay, ca thu ngân và nhật ký thay đổi. Từ `D-047`, hóa đơn/QR/mã chuyển khoản/khoản thu tính theo tab thanh toán (`bill_tabs`): mỗi tab tối đa một khoản thanh toán, mỗi tab tối đa một QR còn hiệu lực; `CALL_STAFF` theo phiên và `REQUEST_BILL` theo tab.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại (mục 1–6). Mục 5 đã triển khai bằng migration `20261221000000_sepay_reconciliation`; mục 6 triển khai bằng `20261221010000_add_cashier_shifts`; migration `20261227000000_add_bill_tabs` chuyển phạm vi thanh toán/QR/yêu cầu sang tab.

## 1. `service_requests`

Yêu cầu gọi nhân viên (theo phiên) hoặc yêu cầu thanh toán (theo tab) của khách.

| Cột                             | Kiểu                   | Null  | Default                       | Ghi chú                                                                 |
| ------------------------------- | ---------------------- | ----- | ----------------------------- | ----------------------------------------------------------------------- |
| `id`                            | `uuid`                 | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                                              |
| `restaurant_id`                 | `uuid`                 | Không | —                             | FK `restaurants.id`                                                     |
| `session_id`                    | `uuid`                 | Không | —                             | FK `sessions.id`                                                        |
| `tab_id`                        | `uuid`                 | Có    | `NULL`                        | FK `bill_tabs.id`; `NULL` cho `CALL_STAFF`, bắt buộc cho `REQUEST_BILL` |
| `type`                          | `ServiceRequestType`   | Không | —                             | `CALL_STAFF`, `REQUEST_BILL`                                            |
| `status`                        | `ServiceRequestStatus` | Không | `PENDING` (đề xuất)           | `PENDING`, `ACKNOWLEDGED`, `DONE`, `CANCELLED`                          |
| `created_at`                    | `timestamptz`          | Không | `now()` (đề xuất)             | Thời điểm khách tạo                                                     |
| `acknowledged_at`               | `timestamptz`          | Có    | `NULL`                        | Thời điểm nhân viên nhận                                                |
| `closed_at`                     | `timestamptz`          | Có    | `NULL`                        | Thời điểm xong hoặc huỷ                                                 |
| `acknowledged_by_membership_id` | `uuid`                 | Có    | `NULL`                        | FK `memberships.id`, ai nhận                                            |
| `closed_by_membership_id`       | `uuid`                 | Có    | `NULL`                        | FK `memberships.id`, ai đóng                                            |
| `updated_at`                    | `timestamptz`          | Không | `now()`                       | thời điểm cập nhật                                                      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `tab_id`, `acknowledged_by_membership_id`, `closed_by_membership_id`.
- FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)` nếu có tab.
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
- Đã bổ sung `acknowledged_by_membership_id` và `closed_by_membership_id` (FK `memberships.id`) khi materialize.
- Không có lý do huỷ theo D-033 (`service_requests` không có `cancelled_reason`); nếu sau này báo cáo cần, thêm cột/ghi audit theo quyết định mới.
- `closed_at` dùng cho cả `DONE` và `CANCELLED`; service đảm bảo có giá trị khi trạng thái cuối.

## 2. `payments`

Khoản thanh toán duy nhất của một tab thanh toán. Giữ `session_id` để báo cáo/ledger/đối soát hiện tại không đổi cách cộng doanh thu; service kiểm tra tab cùng phiên.

| Cột                          | Kiểu                        | Null  | Default                       | Ghi chú                                                            |
| ---------------------------- | --------------------------- | ----- | ----------------------------- | ------------------------------------------------------------------ |
| `id`                         | `uuid`                      | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                                         |
| `restaurant_id`              | `uuid`                      | Không | —                             | FK `restaurants.id`                                                |
| `session_id`                 | `uuid`                      | Không | —                             | FK `sessions.id`; không còn unique theo phiên                      |
| `tab_id`                     | `uuid`                      | Không | —                             | Unique; FK `bill_tabs.id`; mỗi tab tối đa một khoản thu            |
| `method`                     | `PaymentMethod`             | Không | —                             | `CASH`, `VIETQR`                                                   |
| `amount_due_vnd`             | `integer`                   | Không | —                             | Số phải thu                                                        |
| `amount_received_vnd`        | `integer`                   | Không | —                             | Số thực nhận                                                       |
| `reconciliation`             | `ReconciliationStatus`      | Không | —                             | `EXACT`, `UNDERPAID`, `OVERPAID`                                   |
| `reconciliation_note`        | `varchar(200)`              | Có    | `NULL`                        | bắt buộc khi thiếu/thừa, null khi đủ                               |
| `confirmed_at`               | `timestamptz(3)`            | Không | `now()`                       | Thời điểm xác nhận                                                 |
| `confirmed_by_membership_id` | `uuid`                      | Có    | `NULL`                        | FK `memberships.id`; bắt buộc khi nguồn `MANUAL`, null khi `SEPAY` |
| `confirmation_source`        | `PaymentConfirmationSource` | Không | `MANUAL`                      | `MANUAL`/`SEPAY` (migration `20261221000000_sepay_reconciliation`) |
| `sepay_transaction_id`       | `uuid`                      | Có    | `NULL`                        | Unique; FK ghép quán tới `sepay_transactions(restaurant_id, id)`   |

**Khóa và index**

- PK `id`; unique `tab_id`; unique `sepay_transaction_id`; FK `restaurant_id`, `session_id`, `tab_id`, `confirmed_by_membership_id`; composite FK `(session_id, tab_id)` → `bill_tabs(session_id, id)` và `(restaurant_id, sepay_transaction_id)` → `sepay_transactions(restaurant_id, id)`.
- Index `(restaurant_id, confirmed_at)` cho báo cáo doanh thu theo ngày; `(restaurant_id, reconciliation)` nếu báo cáo tách thiếu/thừa.

**Check đã triển khai**

- `payments_amounts`: `amount_due_vnd >= 0 AND amount_received_vnd >= 0`.
- `payments_reconciliation_check`: `EXACT` ⇔ hai số tiền bằng nhau; `UNDERPAID` ⇔ nhỏ hơn; `OVERPAID` ⇔ lớn hơn.
- `payments_reconciliation_note_check`: `EXACT` phải `NULL`; thiếu/thừa phải non-blank.
- `payments_confirmation_source_check` (SePay migration): nhánh `MANUAL` yêu cầu `confirmed_by_membership_id`, tiền mặt không gắn giao dịch; nhánh `SEPAY` yêu cầu `sepay_transaction_id`, `VIETQR`, `EXACT`, `amount_due_vnd > 0`, `amount_received_vnd = amount_due_vnd` và không có người xác nhận.

**Quy tắc và khoảng trống**

- Mỗi tab có tối đa một khoản thanh toán (BR-067); unique `tab_id` là ràng buộc cuối cùng.
- Chỉ Owner/Employee xác nhận thủ công; Kitchen không có quyền (BR-068). Nguồn tự động `SEPAY` tạo payment với `confirmed_by_membership_id = null` theo `BR-104`–`BR-112`.
- Nhân viên nhập số thực nhận; thiếu phải có lý do và gắn `UNDERPAID`; thừa gắn `OVERPAID`; không có luồng hoàn tiền (BR-069).
- Xác nhận thanh toán đóng tab; tab đã đóng không nhận thêm món, QR hay chuyển món. Phiên chỉ đóng khi mọi tab đã đóng (BR-070, BR-123, D-047). Khi `Owner` chọn `APPLY` giao dịch `REVIEW`, khoản thu lưu nguồn `MANUAL` và liên kết đúng giao dịch đã đối chiếu.
- Khách bỏ về: đóng tab với lý do không thanh toán; bill tab vẫn ghi đủ món; báo cáo tách khoản này theo tab (BR-071, BR-126).
- Doanh thu ghi nhận tại `confirmed_at`, theo số thực nhận; ngày tính theo `Asia/Ho_Chi_Minh` (BR-073, D-019). Khoản đang chờ `WAITING_SERVICE`/`REVIEW` chưa phải doanh thu; báo cáo và ca thu ngân vẫn cộng theo từng `Payment`.
- Đã dùng một cột `reconciliation_note` (D-029): bắt buộc non-blank khi `UNDERPAID`/`OVERPAID`, `NULL` khi `EXACT`; đã có CHECK và API/UI M4.
- `amount_due_vnd` là snapshot của bill tại thời điểm đóng; service/billVersion và `bill_fingerprint` đảm bảo không tính lại từ `menu_items` sau này.

## 3. `payment_qrs`

QR VietQR sinh cho một tab thanh toán, có version và thời điểm vô hiệu.

| Cột                    | Kiểu             | Null  | Default                       | Ghi chú                                                    |
| ---------------------- | ---------------- | ----- | ----------------------------- | ---------------------------------------------------------- |
| `id`                   | `uuid`           | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                                 |
| `restaurant_id`        | `uuid`           | Không | —                             | FK `restaurants.id`                                        |
| `session_id`           | `uuid`           | Không | —                             | FK `sessions.id`                                           |
| `tab_id`               | `uuid`           | Không | —                             | FK `bill_tabs.id`; mỗi tab có QR riêng                     |
| `version`              | `integer`        | Không | `1` (đề xuất)                 | Tăng khi sinh lại QR                                       |
| `amount_vnd`           | `integer`        | Không | —                             | Số tiền trên QR                                            |
| `payload`              | `text`           | Không | —                             | Chuỗi QR đã sinh                                           |
| `created_at`           | `timestamptz(3)` | Không | `now()` (đề xuất)             | Thời điểm sinh                                             |
| `invalidated_at`       | `timestamptz(3)` | Có    | `NULL`                        | Có giá trị là QR cũ                                        |
| `transfer_reported_at` | `timestamptz(3)` | Có    | `NULL`                        | migration 2026-12-20 lưu thời điểm khách báo chuyển khoản  |
| `transfer_code`        | `varchar(14)`    | Có    | `NULL`                        | Mã `^SQ[0-9A-F]{12}$` unique theo từng QR; migration SePay |
| `bill_fingerprint`     | `varchar(64)`    | Có    | `NULL`                        | SHA-256 nội dung tiền của bill dùng đối soát tự động       |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `tab_id`; FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)`; unique `transfer_code`; unique `(tab_id, version)`; unique `(restaurant_id, id)` làm đích composite FK cho `sepay_transactions`.
- Partial unique `payment_qrs_one_active` trên `(tab_id) WHERE invalidated_at IS NULL` để mỗi tab chỉ có một QR còn hiệu lực.
- CHECK `payment_qrs_version_positive`: `version >= 1 AND amount_vnd > 0`; CHECK `payment_qrs_transfer_identity_check`: `transfer_code` và `bill_fingerprint` cùng null hoặc cùng có giá trị đúng format.

**Quy tắc và khoảng trống**

- VietQR dùng tài khoản của quán, số phải thu và mã của tab; khách báo đã chuyển, nhân viên kiểm tra tiền về rồi xác nhận (`BR-072`, `BR-122`). Khi SePay được bật, mỗi QR mới có `transfer_code` `SQ` riêng và `bill_fingerprint` của tab để đối chiếu tự động; QR cũ để trống cặp cột này.
- Nhân viên cấp QR theo tab, khách xem tại màn hình đơn của tab. Khi hóa đơn tab đổi (tạo/hủy/từ chối/chuyển món), chỉ QR của tab bị ảnh hưởng mất hiệu lực và giao dịch `WAITING_SERVICE` của tab đó chuyển `REVIEW`. Nếu khách đã báo chuyển hoặc có giao dịch SePay đang chờ, giữ thông báo/giao dịch để đối chiếu trước khi cấp lại (`OQ-11`, `BR-105`–`BR-109`).
- `payload` là snapshot; không cần join `restaurant_payment_accounts` khi hiển thị lại QR cũ.
- Chưa có `expires_at`; QR chỉ dựa vào `invalidated_at` và versioning (chưa làm TTL QR).
- `bill_tabs.payment_reference` theo `^SL[0-9A-F]{12}$` (`OQ-DB-09`, chuyển từ `sessions`); `payment_qrs.transfer_code` theo `^SQ[0-9A-F]{12}$`. Khách báo chuyển lưu `transfer_reported_at` (idempotent).

## 4. `audit_logs`

Nhật ký thay đổi cấu hình, món, bàn, tuỳ chọn, nhân viên và tài khoản nhận tiền.

| Cột                   | Kiểu              | Null  | Default                       | Ghi chú                                          |
| --------------------- | ----------------- | ----- | ----------------------------- | ------------------------------------------------ |
| `id`                  | `uuid`            | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                       |
| `restaurant_id`       | `uuid`            | Không | —                             | FK `restaurants.id`                              |
| `actor_membership_id` | `uuid`            | Không | —                             | FK `memberships.id`                              |
| `actor_role`          | `StaffRole`       | Không | —                             | Snapshot vai trò tại thời điểm ghi               |
| `entity_type`         | `AuditEntityType` | Không | —                             | Loại đối tượng bị đổi                            |
| `entity_id`           | `uuid`            | Không | —                             | ID đối tượng                                     |
| `action`              | `AuditAction`     | Không | —                             | `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR` |
| `old_values`          | `jsonb`           | Có    | `NULL`                        | giá trị trước/sau (M4)                           |
| `new_values`          | `jsonb`           | Có    | `NULL`                        | `null` khi xoá tuỳ chọn                          |
| `occurred_at`         | `timestamptz`     | Không | `now()` (đề xuất)             | Thời điểm                                        |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `actor_membership_id`.
- Đã có index `(restaurant_id, occurred_at)` cho tra cứu theo quán và thời gian.
- Đã có index `(entity_type, entity_id, occurred_at)` cho lịch sử một đối tượng.

**Quy tắc và khoảng trống**

- Mọi thay đổi món và bàn ghi ai, lúc nào, giá trị trước và sau (BR-082).
- Phạm vi enum hiện tại: settings, payment account, membership, bàn, danh mục, món, tuỳ chọn.
- Đã materialize `old_values`/`new_values` JSONB trong Prisma schema và migration init (`audit_logs_tenant_time`, `audit_logs_entity_time`); đợt 5 M4 ghi audit cho món/tuỳ chọn/bàn trong cùng transaction và API/UI chỉ Owner xem. PR #32 ghi audit `MEMBERSHIP` khi tạo/sửa vai trò, trạng thái, mật khẩu hoặc avatar nhân viên. Các thay đổi phiên/đơn/thanh toán vẫn ngoài phạm vi audit tối thiểu.
- **Thiếu audit cho phiên/đơn/thanh toán** trong enum; nếu muốn truy vết các thay đổi đó, mở rộng enum hoặc dùng bảng lịch sử riêng.
- `actor_membership_id` not null nghĩa là không ghi được thao tác của Guest hoặc system; nếu cần, thêm `actor_type` hoặc cho phép null.
- `action` chưa có `DELETE` vì không xoá cứng; nếu có ngoại lệ, bổ sung.
- Audit là append-only; không update/delete.

## 5. Dữ liệu đối soát SePay (đã triển khai)

Mô hình sau phục vụ `BR-104`–`BR-112`, đã áp dụng bằng migration `20261221000000_sepay_reconciliation`. Một QR có thể nhận hai lần chuyển thật, còn một giao dịch chỉ được dùng cho tối đa một khoản thu. Khi chưa xác định được QR, vẫn cần lưu tiền vào của đúng quán.

```mermaid
erDiagram
    BILL_TABS ||--o{ PAYMENT_QRS : issues
    PAYMENT_QRS o|--o{ SEPAY_TRANSACTIONS : identifies
    SEPAY_TRANSACTIONS o|--o| PAYMENTS : funds
    BILL_TABS ||--o| PAYMENTS : settles
    MEMBERSHIPS o|--o{ PAYMENTS : confirms
```

### Mã chuyển khoản gắn với từng lần cấp QR

`payment_reference` nằm trên `bill_tabs` (migration sao chép từ `sessions` rồi bỏ cột cũ). Đã thêm hai cột cùng trống cho QR cũ hoặc cùng có giá trị cho QR mới: `transfer_code varchar(14) UNIQUE` theo `^SQ[0-9A-F]{12}$` và `bill_fingerprint varchar(64)` gồm 64 chữ số thập lục phân. Ràng buộc `CHECK` kiểm tra cả cặp và định dạng. Sinh mã ngẫu nhiên, thử lại nếu đụng khóa duy nhất. Tiền tố `SQ` tách khỏi `SL` của tab. Không tự ghép QR cũ dù bằng tiền.

Khi cấp QR, tính SHA-256 trên JSON của các bộ `[id, quantity, unitPriceVnd]` xếp tăng theo UUID của dòng, loại `CANCELLED` và `REJECTED`. Tính lại từ dữ liệu máy chủ khi đối soát. `READY → SERVED` giữ nguyên giá trị này; thay một món bằng món cùng giá sẽ đổi giá trị. Vẫn dùng `billVersion` có trạng thái cho xác nhận thủ công (`checkout/bill-version.util.ts`, `orders/orders.repo.ts`).

Nếu QR đang hiệu lực của tab khớp nội dung tính tiền, số tiền và tài khoản nhận, trả lại đúng mã và phiên bản đó. So sánh bằng mã hiện có trước khi sinh mã mới. Khi cấp bản mới, vô hiệu bản cũ trong cùng giao dịch cơ sở dữ liệu, giữ khóa duy nhất theo tab và phiên bản. Tôn trọng cả báo chuyển của khách lẫn tiền ngân hàng đang chờ xử lý.

### Bảng `sepay_transactions`

Mỗi dòng là một giao dịch tiền vào đã xác thực. Các cột bắt buộc trừ khi ghi rõ cho phép `NULL`. Dùng `ON DELETE RESTRICT` cho các khóa ngoại.

- `id uuid` là khóa chính nội bộ. `restaurant_id uuid` tham chiếu quán do máy chủ xác định. `provider_transaction_id bigint UNIQUE` lưu `id` của SePay trong một môi trường riêng. Không dùng số tiền, `referenceCode` hay mã QR làm khóa chống trùng.
- `amount_vnd bigint CHECK (amount_vnd > 0)` giữ được cả khoản vượt giới hạn `integer` của `payments`. `occurred_at`, `received_at` dùng `timestamptz(3)` cho lúc giao dịch và lúc nhận lần đầu. Giữ mã ngân hàng `gateway text`, bốn số cuối `account_last4 varchar(4)` và kết quả so khớp `account_matched boolean`. Không lưu toàn bộ thông báo.
- `transfer_code varchar(14)` có thể trống nếu thiếu hoặc mơ hồ. `payment_qr_id uuid` có thể trống nếu chưa ghép được. Dùng FK `(restaurant_id, payment_qr_id)` đến khóa duy nhất `(restaurant_id, id)` trên `payment_qrs`. Suy ra tab (và phiên) từ QR, không tự ghép bằng số tiền.
- `status` nhận `WAITING_SERVICE`, `REVIEW`, `APPLIED` hoặc `DISMISSED`; `reason_code text` ghi nguyên nhân chờ hoặc ngoại lệ. `WAITING_SERVICE` bắt buộc có QR khớp. `REVIEW` giữ được cả giao dịch chưa biết bàn. `DISMISSED` chỉ kết thúc kiểm tra, không ghi thu.
- `waiting_started_at timestamptz(3)` trống nếu chưa từng vào `WAITING_SERVICE`. Giữ mốc này khi chuyển sang `REVIEW` và khi có thêm giao dịch thứ hai trong lúc bàn đang chờ giao. Tab tạm khóa gọi thêm khi có giao dịch đã vào trạng thái chờ giao và vẫn còn `WAITING_SERVICE` hoặc `REVIEW`. Máy chủ suy ra `orderingPaused` theo tab từ dữ liệu này.
- `resolved_at timestamptz(3)`, `resolved_by_membership_id uuid`, `resolution_note varchar(200)` trống khi đang chờ. Khi tự ghi thu, chỉ điền thời điểm. Khi giải quyết ngoại lệ, bắt buộc đủ cả ba trường, lý do có nội dung và người xử lý là `Owner` cùng quán (`D-041`). Giữ nguyên bằng chứng ban đầu.
- Tra cứu theo QR bằng `(restaurant_id, payment_qr_id)` và hàng đợi `REVIEW` bằng partial index `sepay_transactions_review_queue` theo `(restaurant_id, received_at DESC, id DESC) WHERE status = 'REVIEW'`; các truy vấn theo trạng thái/thời gian dùng `sepay_transactions_tenant_status_received` và `sepay_transactions_tenant_received`. Đối chiếu kế hoạch truy vấn trên dữ liệu thử trước khi giữ các chỉ mục.

### Bảo vệ khoản thu và lịch sử

Đã thêm `payments.confirmation_source` bắt buộc (`MANUAL` hoặc `SEPAY`) và `sepay_transaction_id uuid UNIQUE` cho phép trống. Dùng FK ghép cùng quán như trên. Từ `D-047`, ràng buộc duy nhất là `payments.tab_id` (không còn `payments.session_id`); một phiên có thể có nhiều `Payment` cho các tab khác nhau. `CHECK` theo hai nhánh:

- `MANUAL`: bắt buộc `confirmed_by_membership_id`. Tiền mặt không được liên kết giao dịch. Khi `Owner` chọn `APPLY`, khoản thu VietQR phải liên kết đúng giao dịch đã đối chiếu và người xác nhận phải là chủ quán xử lý ngoại lệ.
- `SEPAY`: bắt buộc liên kết giao dịch, `VIETQR`, `EXACT`, số phải thu dương và `confirmed_by_membership_id IS NULL`. Điều kiện đóng phiên nằm ở [schema phiên](schema-sessions.md#đóng-phiên-tự-động-đã-triển-khai).

Trong cùng giao dịch cơ sở dữ liệu, kiểm tra đúng quán, phiên, tab, QR, số tiền, nguồn và trạng thái trước khi chuyển sang `APPLIED` và tạo `Payment`. `CHECK` từng dòng không kiểm tra được quan hệ này. Lưu người giải quyết trên giao dịch khi có thao tác thủ công; không tạo nhân viên giả cho `audit_logs`. Báo cáo và ca thu ngân cộng `payments.amount_received_vnd` tại `confirmed_at` theo từng khoản thu của tab.

### Chuyển đổi và vận hành

1. Thêm bảng và cột tương thích với luồng cũ, mặc định nguồn thủ công cho lần ghi cũ. Điền và kiểm tra nguồn trên dữ liệu lịch sử. Không gán mã mới cho QR đã phát hành.
2. Cập nhật các nơi đọc tên người xác nhận và hợp đồng API trước khi cho phép thiếu người xác nhận. Kiểm tra khóa, `CHECK` và dữ liệu cũ rồi mới bật nhận thông báo trong môi trường thử riêng.
3. Khi cần dừng, tắt `SEPAY_ENABLED` để ngừng nhận tự động, giữ dữ liệu để đối soát và duy trì thu thủ công có kiểm tra khoản chờ. Không khôi phục bản đọc luôn yêu cầu nhân viên sau khi đã có bản ghi tự động. Xem [hợp đồng và xử lý đồng thời](../../domain/use-cases-core-flows.md#hợp-đồng-uc-09).

## 6. `cashier_shifts` (đã triển khai)

Ca thu ngân chung cho cả quán, lưu snapshot doanh thu và tiền mặt khi chốt ca (migration `20261221010000_add_cashier_shifts`). Không hỗ trợ thu/chi tiền mặt giữa ca.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                      |
| ------------------------- | -------------------- | ----- | ------------------- | -------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                   |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                          |
| `status`                  | `CashierShiftStatus` | Không | `OPEN`              | `OPEN`, `CLOSED`                             |
| `opening_cash_vnd`        | `integer`            | Không | —                   | Tiền mặt đầu ca, CHECK `>= 0`                |
| `cash_revenue_vnd`        | `integer`            | Không | `0`                 | Tổng `Payment` tiền mặt đã xác nhận trong ca |
| `transfer_revenue_vnd`    | `integer`            | Không | `0`                 | Tổng `Payment` `VIETQR` đã xác nhận trong ca |
| `total_revenue_vnd`       | `integer`            | Không | `0`                 | `cash_revenue_vnd + transfer_revenue_vnd`    |
| `expected_cash_vnd`       | `integer`            | Không | —                   | `opening_cash_vnd + cash_revenue_vnd`        |
| `counted_cash_vnd`        | `integer`            | Có    | `NULL`              | Tiền mặt kiểm đếm khi chốt ca                |
| `cash_difference_vnd`     | `integer`            | Có    | `NULL`              | `counted_cash_vnd - expected_cash_vnd`       |
| `difference_reason`       | `varchar(200)`       | Có    | `NULL`              | Bắt buộc non-blank khi chênh lệch khác 0     |
| `payment_count`           | `integer`            | Không | `0`                 | Số `Payment` đã xác nhận trong ca            |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở                                 |
| `opened_by_membership_id` | `uuid`               | Không | —                   | FK `memberships.id`                          |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm chốt                               |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; người mở hoặc Owner     |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                           |

**Khóa, index và CHECK**

- PK `id`; FK `restaurant_id`, `opened_by_membership_id`, `closed_by_membership_id`.
- Partial unique `cashier_shifts_one_open_per_restaurant` trên `(restaurant_id) WHERE status = 'OPEN'` (BR-114).
- Index `(restaurant_id, opened_at DESC, id DESC)` và `(restaurant_id, status, opened_at DESC, id DESC)`.
- CHECK `opening_cash_nonnegative`, `counted_cash_nonnegative`, `totals_nonnegative`, `totals_match` (`total_revenue = cash + transfer`, `expected_cash = opening + cash`), `state_check` (OPEN chưa có số chốt; CLOSED bắt buộc đủ mốc, người chốt, tiền kiểm đếm, chênh lệch và lý do khi lệch).

**Quy tắc**

- `Owner`/`Employee` mở ca; người mở hoặc `Owner` chốt ca; `Owner` xem toàn bộ lịch sử, `Employee` chỉ thấy ca mình mở (`D-044`).
- Tổng ca lấy từ `Payment.confirmedAt` trong `[openedAt, closedAt]` theo `amountReceivedVnd`; một phiên nhiều tab thanh toán vẫn cộng theo từng `Payment`. Giao dịch SePay `WAITING_SERVICE`/`REVIEW` nhận trong ca chưa tính vào doanh thu, hiển thị riêng qua API `pendingSepay` (`BR-115`, `BR-126`).
- Ca `OPEN` quá hạn khi sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc mở từ 16 giờ: `elapsedMinutes`/`isOverdue` chỉ cảnh báo, không tự đóng; lịch sử ca kéo dài qua từ hai ngày trả `dailyBreakdown` (`D-045`, `BR-116`, `BR-117`).

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize/M4: `payments` có `reconciliation_note` + `confirmed_by_membership_id`; `payment_qrs` có unique version, partial unique QR còn hiệu lực và `transfer_reported_at`; `audit_logs` có `old_values`/`new_values` và ghi cho món/tuỳ chọn/bàn; `service_requests` có người nhận/đóng và `updated_at`.
- Đã bổ sung qua migration SePay/cashier shifts/avatar/bill tabs: `sepay_transactions`, `payments.confirmation_source`/`sepay_transaction_id`/`tab_id`, `sessions.close_source`, `payment_qrs.transfer_code`/`bill_fingerprint`/`tab_id`, `service_requests.tab_id`, `cashier_shifts`, `users.avatar_url`, composite FK ghép quán cho SePay và composite FK cùng phiên cho `order_items`/`payments`/`payment_qrs`/`service_requests` → `bill_tabs`; `payments.session_id` giữ lại nhưng không còn unique.
- Còn lại: `audit_logs` chưa phủ phiên/đơn/thanh toán; `service_requests` không có lý do huỷ (D-033); `payment_qrs` không có TTL; FK đơn cột ở các bảng cũ không chặn chéo tenant nên service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Phiên phục vụ](./schema-sessions.md)
- [Đơn và món](./schema-orders.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
