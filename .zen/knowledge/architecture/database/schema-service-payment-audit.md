---
title: Schema nhóm dịch vụ, thanh toán và audit
type: knowledge
status: active
updated: 2026-12-20
---

# Schema nhóm dịch vụ, thanh toán và audit

> TL;DR: Bốn bảng cho yêu cầu từ khách, khoản thanh toán của phiên, QR VietQR có version và nhật ký thay đổi. Mỗi phiên có tối đa một khoản thanh toán; mỗi loại yêu cầu có tối đa một bản ghi mở; QR cũ bị vô hiệu khi bill đổi.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại; `erd-full.dbml`/`erd-core.dbml` đã đồng bộ schema ngày 2026-12-20. Các bảng dưới đây mô tả schema hiện tại.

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

- Mỗi phiên có một khoản thanh toán (BR-067); unique `session_id` là ràng buộc cuối cùng.
- Chỉ Owner/Employee xác nhận thanh toán; Kitchen không có quyền (BR-068).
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

- VietQR: mỗi quán cấu hình ngân hàng nhận tiền; QR sinh đúng số tiền và nội dung tham chiếu phiên; khách báo đã chuyển; nhân viên đối chiếu và xác nhận; không có webhook (BR-072).
- QR chỉ hiện ở màn hình đóng phiên; nếu bill đổi, sinh lại và vô hiệu QR cũ (`OQ-11`).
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
