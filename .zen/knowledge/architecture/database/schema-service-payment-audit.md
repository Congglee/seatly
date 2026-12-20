---
title: Schema nhóm dịch vụ, thanh toán và audit
type: knowledge
status: active
updated: 2026-12-21
last_verified: 2026-12-21
---

# Schema nhóm dịch vụ, thanh toán và audit

> TL;DR: Bốn bảng cho yêu cầu từ khách, khoản thanh toán của phiên, QR VietQR có version và nhật ký thay đổi. Mỗi phiên có tối đa một khoản thanh toán; mỗi loại yêu cầu có tối đa một bản ghi mở; QR cũ bị vô hiệu khi bill đổi.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại (mục 1–5). Mục 5 đã được triển khai bằng migration `20261221000000_sepay_reconciliation`.

## 1. `service_requests`

Yêu cầu gọi nhân viên hoặc yêu cầu thanh toán của khách trong một phiên.

| Cột                             | Kiểu                   | Null  | Default                       | Ghi chú                                        |
| ------------------------------- | ---------------------- | ----- | ----------------------------- | ---------------------------------------------- |
| `id`                            | `uuid`                 | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                     |
| `restaurant_id`                 | `uuid`                 | Không | —                             | FK `restaurants.id`                            |
| `session_id`                    | `uuid`                 | Không | —                             | FK `sessions.id`                               |
| `type`                          | `ServiceRequestType`   | Không | —                             | `CALL_STAFF`, `REQUEST_BILL`                   |
| `status`                        | `ServiceRequestStatus` | Không | `PENDING` (đề xuất)           | `PENDING`, `ACKNOWLEDGED`, `DONE`, `CANCELLED` |
| `created_at`                    | `timestamptz`          | Không | `now()` (đề xuất)             | Thời điểm khách tạo                            |
| `acknowledged_at`               | `timestamptz`          | Có    | `NULL`                        | Thời điểm nhân viên nhận                       |
| `closed_at`                     | `timestamptz`          | Có    | `NULL`                        | Thời điểm xong hoặc huỷ                        |
| `acknowledged_by_membership_id` | `uuid`                 | Có    | `NULL`                        | FK `memberships.id`, ai nhận                   |
| `closed_by_membership_id`       | `uuid`                 | Có    | `NULL`                        | FK `memberships.id`, ai đóng                   |
| `updated_at`                    | `timestamptz`          | Không | `now()`                       | thời điểm cập nhật                             |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `acknowledged_by_membership_id`, `closed_by_membership_id`.
- Partial unique: `UNIQUE (session_id, type) WHERE status IN ('PENDING', 'ACKNOWLEDGED')` (BR-057) đã apply.
- Đã có index `(restaurant_id, status, created_at)` cho hàng đợi yêu cầu.
- Đã có index `(session_id, type, status)`.

**Quy tắc và khoảng trống**

- Yêu cầu thuộc phiên, gồm `CALL_STAFF` hoặc `REQUEST_BILL` (BR-055).
- `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED` (BR-056).
- Mỗi phiên tối đa một yêu cầu mở cho mỗi loại; bấm lại khi đang chờ không tạo bản ghi mới (BR-057).
- Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng (BR-058).
- Không có chat hoặc ghi chú tự do; chỉ ghi thời điểm tạo, nhận, xong để đo phản hồi (BR-059).
- Đã bổ sung `acknowledged_by_membership_id` và `closed_by_membership_id` (FK `memberships.id`) khi materialize.
- Không có lý do huỷ theo D-033 (`service_requests` không có `cancelled_reason`); nếu sau này báo cáo cần, thêm cột/ghi audit theo quyết định mới.
- `closed_at` dùng cho cả `DONE` và `CANCELLED`; service đảm bảo có giá trị khi trạng thái cuối.

## 2. `payments`

Khoản thanh toán duy nhất của một phiên.

| Cột                          | Kiểu                   | Null  | Default                       | Ghi chú                              |
| ---------------------------- | ---------------------- | ----- | ----------------------------- | ------------------------------------ |
| `id`                         | `uuid`                 | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                           |
| `restaurant_id`              | `uuid`                 | Không | —                             | FK `restaurants.id`                  |
| `session_id`                 | `uuid`                 | Không | —                             | Unique; FK `sessions.id`             |
| `method`                     | `PaymentMethod`        | Không | —                             | `CASH`, `VIETQR`                     |
| `amount_due_vnd`             | `integer`              | Không | —                             | Số phải thu                          |
| `amount_received_vnd`        | `integer`              | Không | —                             | Số thực nhận                         |
| `reconciliation`             | `ReconciliationStatus` | Không | —                             | `EXACT`, `UNDERPAID`, `OVERPAID`     |
| `reconciliation_note`        | `varchar(200)`         | Có    | `NULL`                        | bắt buộc khi thiếu/thừa, null khi đủ |
| `confirmed_at`               | `timestamptz`          | Không | `now()` (đề xuất)             | Thời điểm xác nhận                   |
| `confirmed_by_membership_id` | `uuid`                 | Không | —                             | FK `memberships.id`, ai xác nhận     |

**Khóa và index**

- PK `id`; unique `session_id`; FK `restaurant_id`, `session_id`, `confirmed_by_membership_id`.
- Đã có index `(restaurant_id, confirmed_at)` cho báo cáo doanh thu theo ngày.
- Đã có index `(restaurant_id, reconciliation)` nếu báo cáo tách thiếu/thừa.

**Check đề xuất**

- `amount_due_vnd >= 0`
- `amount_received_vnd >= 0`
- `reconciliation` phải khớp quan hệ giữa hai số tiền; nên kiểm tra ở service hoặc bằng trigger/CHECK phức hợp.

**Quy tắc và khoảng trống**

- Mỗi phiên có tối đa một khoản thanh toán (BR-067); unique `session_id` là ràng buộc cuối cùng.
- Chỉ Owner/Employee xác nhận thủ công; Kitchen không có quyền (BR-068).
- Nhân viên nhập số thực nhận; thiếu phải có lý do và gắn `UNDERPAID`; thừa gắn `OVERPAID`; không có luồng hoàn tiền (BR-069).
- Xác nhận thanh toán đóng phiên; sau đó không nhận thêm món (BR-070, D-021).
- Khách bỏ về: đóng phiên với lý do không thanh toán; bill vẫn ghi đủ món; báo cáo tách khoản này (BR-071).
- Doanh thu ghi nhận tại `confirmed_at`, theo số thực nhận; ngày tính theo `Asia/Ho_Chi_Minh` (BR-073, D-019).
- Đã dùng một cột `reconciliation_note` (D-029): bắt buộc non-blank khi `UNDERPAID`/`OVERPAID`, `NULL` khi `EXACT`; đã có CHECK và API/UI M4.
- Đã bổ sung `confirmed_by_membership_id` (FK `memberships.id`) khi materialize; API trả `confirmedByName`.
- `amount_due_vnd` là snapshot của bill tại thời điểm đóng; service/billVersion đảm bảo không tính lại từ `menu_items` sau này.

## 3. `payment_qrs`

QR VietQR sinh cho một phiên, có version và thời điểm vô hiệu.

| Cột                    | Kiểu          | Null  | Default                       | Ghi chú                                                   |
| ---------------------- | ------------- | ----- | ----------------------------- | --------------------------------------------------------- |
| `id`                   | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                                |
| `restaurant_id`        | `uuid`        | Không | —                             | FK `restaurants.id`                                       |
| `session_id`           | `uuid`        | Không | —                             | FK `sessions.id`                                          |
| `version`              | `integer`     | Không | `1` (đề xuất)                 | Tăng khi sinh lại QR                                      |
| `amount_vnd`           | `integer`     | Không | —                             | Số tiền trên QR                                           |
| `payload`              | `text`        | Không | —                             | Chuỗi QR đã sinh                                          |
| `created_at`           | `timestamptz` | Không | `now()` (đề xuất)             | Thời điểm sinh                                            |
| `invalidated_at`       | `timestamptz` | Có    | `NULL`                        | Có giá trị là QR cũ                                       |
| `transfer_reported_at` | `timestamptz` | Có    | `NULL`                        | migration 2026-12-20 lưu thời điểm khách báo chuyển khoản |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`.
- Đã có unique `(session_id, version)` trong Prisma/migration.
- Đã có partial unique `(session_id) WHERE invalidated_at IS NULL` để mỗi phiên chỉ có một QR còn hiệu lực.
- Đã có index `(session_id, version)`.

**Quy tắc và khoảng trống**

- Hiện VietQR dùng tài khoản của quán, số phải thu và mã phiên; khách báo đã chuyển, nhân viên kiểm tra tiền về rồi xác nhận (`BR-072`).
- Nhân viên cấp QR, khách xem tại màn hình đơn. Khi hóa đơn đổi, QR cũ mất hiệu lực. Nếu khách đã báo chuyển, giữ thông báo để đối chiếu trước khi cấp lại (`OQ-11`).
- `payload` là snapshot; không cần join `restaurant_payment_accounts` khi hiển thị lại QR cũ.
- DBML hiện tại đã khai báo composite unique `(session_id, version)`; partial unique QR còn hiệu lực nằm trong migration SQL.
- Chưa có `expires_at`; QR chỉ dựa vào `invalidated_at` và versioning (chưa làm TTL QR).
- Format memo ngân hàng/VietQR đã chốt `^SL[0-9A-F]{12}$` (`OQ-DB-09`) và có CHECK trong migration; khách báo chuyển lưu `transfer_reported_at` (idempotent).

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
- Đã materialize `old_values`/`new_values` JSONB trong Prisma schema và migration init (`audit_logs_tenant_time`, `audit_logs_entity_time`); đợt 5 M4 ghi audit cho món/tuỳ chọn/bàn trong cùng transaction và API/UI chỉ Owner xem. Các thay đổi phiên/đơn/thanh toán vẫn ngoài phạm vi audit tối thiểu.
- Chưa audit thay đổi tài khoản nhân viên/API quản lý tài khoản (trang `/manage/accounts` còn mock).
- **Thiếu audit cho phiên/đơn/thanh toán** trong enum; nếu muốn truy vết các thay đổi đó, mở rộng enum hoặc dùng bảng lịch sử riêng.
- `actor_membership_id` not null nghĩa là không ghi được thao tác của Guest hoặc system; nếu cần, thêm `actor_type` hoặc cho phép null.
- `action` chưa có `DELETE` vì không xoá cứng; nếu có ngoại lệ, bổ sung.
- Audit là append-only; không update/delete.

## 5. Dữ liệu đối soát SePay (đã triển khai)

Mô hình sau phục vụ `BR-104`–`BR-112`, đã áp dụng bằng migration `20261221000000_sepay_reconciliation`. Một QR có thể nhận hai lần chuyển thật, còn một giao dịch chỉ được dùng cho tối đa một khoản thu. Khi chưa xác định được QR, vẫn cần lưu tiền vào của đúng quán.

```mermaid
erDiagram
    SESSIONS ||--o{ PAYMENT_QRS : issues
    PAYMENT_QRS o|--o{ SEPAY_TRANSACTIONS : identifies
    SEPAY_TRANSACTIONS o|--o| PAYMENTS : funds
    SESSIONS ||--o| PAYMENTS : settles
    MEMBERSHIPS o|--o{ PAYMENTS : confirms
```

### Mã chuyển khoản gắn với từng lần cấp QR

Giữ `sessions.payment_reference` cho dữ liệu cũ. Đã thêm hai cột cùng trống cho QR cũ hoặc cùng có giá trị cho QR mới: `transfer_code varchar(14) UNIQUE` theo `^SQ[0-9A-F]{12}$` và `bill_fingerprint varchar(64)` gồm 64 chữ số thập lục phân. Ràng buộc `CHECK` kiểm tra cả cặp và định dạng. Sinh mã ngẫu nhiên, thử lại nếu đụng khóa duy nhất. Tiền tố `SQ` tách khỏi `SL` của phiên. Không tự ghép QR cũ dù bằng tiền.

Khi cấp QR, tính SHA-256 trên JSON của các bộ `[id, quantity, unitPriceVnd]` xếp tăng theo UUID của dòng, loại `CANCELLED` và `REJECTED`. Tính lại từ dữ liệu máy chủ khi đối soát. `READY → SERVED` giữ nguyên giá trị này; thay một món bằng món cùng giá sẽ đổi giá trị. Vẫn dùng `billVersion` có trạng thái cho xác nhận thủ công (`checkout/bill-version.util.ts`, `orders/orders.repo.ts`).

Nếu QR đang hiệu lực khớp nội dung tính tiền, số tiền và tài khoản nhận, trả lại đúng mã và phiên bản đó. So sánh bằng mã hiện có trước khi sinh mã mới. Khi cấp bản mới, vô hiệu bản cũ trong cùng giao dịch cơ sở dữ liệu, giữ khóa duy nhất theo phiên và phiên bản. Tôn trọng cả báo chuyển của khách lẫn tiền ngân hàng đang chờ xử lý.

### Bảng `sepay_transactions`

Mỗi dòng là một giao dịch tiền vào đã xác thực. Các cột bắt buộc trừ khi ghi rõ cho phép `NULL`. Dùng `ON DELETE RESTRICT` cho các khóa ngoại.

- `id uuid` là khóa chính nội bộ. `restaurant_id uuid` tham chiếu quán do máy chủ xác định. `provider_transaction_id bigint UNIQUE` lưu `id` của SePay trong một môi trường riêng. Không dùng số tiền, `referenceCode` hay mã QR làm khóa chống trùng.
- `amount_vnd bigint CHECK (amount_vnd > 0)` giữ được cả khoản vượt giới hạn `integer` của `payments`. `occurred_at`, `received_at` dùng `timestamptz(3)` cho lúc giao dịch và lúc nhận lần đầu. Giữ mã ngân hàng `gateway text`, bốn số cuối `account_last4 varchar(4)` và kết quả so khớp `account_matched boolean`. Không lưu toàn bộ thông báo.
- `transfer_code varchar(14)` có thể trống nếu thiếu hoặc mơ hồ. `payment_qr_id uuid` có thể trống nếu chưa ghép được. Dùng FK `(restaurant_id, payment_qr_id)` đến khóa duy nhất `(restaurant_id, id)` trên `payment_qrs`. Suy ra phiên từ QR, không tự ghép bằng số tiền.
- `status` nhận `WAITING_SERVICE`, `REVIEW`, `APPLIED` hoặc `DISMISSED`; `reason_code text` ghi nguyên nhân chờ hoặc ngoại lệ. `WAITING_SERVICE` bắt buộc có QR khớp. `REVIEW` giữ được cả giao dịch chưa biết bàn. `DISMISSED` chỉ kết thúc kiểm tra, không ghi thu.
- `waiting_started_at timestamptz(3)` trống nếu chưa từng vào `WAITING_SERVICE`. Giữ mốc này khi chuyển sang `REVIEW` và khi có thêm giao dịch thứ hai trong lúc bàn đang chờ giao. Phiên tạm khóa gọi thêm khi có giao dịch đã vào trạng thái chờ giao và vẫn còn `WAITING_SERVICE` hoặc `REVIEW`. Máy chủ suy ra `orderingPaused` từ dữ liệu này.
- `resolved_at timestamptz(3)`, `resolved_by_membership_id uuid`, `resolution_note varchar(200)` trống khi đang chờ. Khi tự ghi thu, chỉ điền thời điểm. Khi giải quyết ngoại lệ, bắt buộc đủ cả ba trường, lý do có nội dung và người xử lý là `Owner` cùng quán (`D-041`). Giữ nguyên bằng chứng ban đầu.
- Tra cứu theo QR bằng `(restaurant_id, payment_qr_id)` và lấy danh sách chờ theo `(restaurant_id, received_at DESC, id DESC)` với điều kiện `status IN ('WAITING_SERVICE','REVIEW')`. Đối chiếu kế hoạch truy vấn trên dữ liệu thử trước khi giữ các chỉ mục.

### Bảo vệ khoản thu và lịch sử

Đã thêm `payments.confirmation_source` bắt buộc (`MANUAL` hoặc `SEPAY`) và `sepay_transaction_id uuid UNIQUE` cho phép trống. Dùng FK ghép cùng quán như trên. Giữ unique `payments.session_id` và các kiểm tra chênh lệch hiện tại. `CHECK` theo hai nhánh:

- `MANUAL`: bắt buộc `confirmed_by_membership_id`. Tiền mặt không được liên kết giao dịch. Khi `Owner` chọn `APPLY`, khoản thu VietQR phải liên kết đúng giao dịch đã đối chiếu và người xác nhận phải là chủ quán xử lý ngoại lệ.
- `SEPAY`: bắt buộc liên kết giao dịch, `VIETQR`, `EXACT`, số phải thu dương và `confirmed_by_membership_id IS NULL`. Điều kiện đóng phiên nằm ở [schema phiên](schema-sessions.md#đóng-phiên-tự-động-đã-triển-khai).

Trong cùng giao dịch cơ sở dữ liệu, kiểm tra đúng quán, phiên, QR, số tiền, nguồn và trạng thái trước khi chuyển sang `APPLIED` và tạo `Payment`. `CHECK` từng dòng không kiểm tra được quan hệ này. Lưu người giải quyết trên giao dịch khi có thao tác thủ công; không tạo nhân viên giả cho `audit_logs`. Báo cáo chỉ cộng `payments.amount_received_vnd` tại `confirmed_at`.

### Chuyển đổi và vận hành

1. Thêm bảng và cột tương thích với luồng cũ, mặc định nguồn thủ công cho lần ghi cũ. Điền và kiểm tra nguồn trên dữ liệu lịch sử. Không gán mã mới cho QR đã phát hành.
2. Cập nhật các nơi đọc tên người xác nhận và hợp đồng API trước khi cho phép thiếu người xác nhận. Kiểm tra khóa, `CHECK` và dữ liệu cũ rồi mới bật nhận thông báo trong môi trường thử riêng.
3. Khi cần dừng, tắt `SEPAY_ENABLED` để ngừng nhận tự động, giữ dữ liệu để đối soát và duy trì thu thủ công có kiểm tra khoản chờ. Không khôi phục bản đọc luôn yêu cầu nhân viên sau khi đã có bản ghi tự động. Xem [hợp đồng và xử lý đồng thời](../../domain/use-cases-core-flows.md#hợp-đồng-uc-09).

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize/M4: `payments` có `reconciliation_note` + `confirmed_by_membership_id`; `payment_qrs` có unique version, partial unique QR còn hiệu lực và `transfer_reported_at`; `audit_logs` có `old_values`/`new_values` và ghi cho món/tuỳ chọn/bàn; `service_requests` có người nhận/đóng và `updated_at`.
- Còn lại: `audit_logs` chưa phủ phiên/đơn/thanh toán; `service_requests` không có lý do huỷ (D-033); `payment_qrs` không có TTL; FK đơn cột không chặn chéo tenant nên service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Phiên phục vụ](./schema-sessions.md)
- [Đơn và món](./schema-orders.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
