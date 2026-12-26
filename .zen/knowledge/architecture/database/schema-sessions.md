---
title: Schema phiên phục vụ
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Schema phiên phục vụ

> TL;DR: Hai bảng cho phiên và lịch sử chuyển bàn. Mỗi bàn có tối đa một phiên `OPEN`; phiên đóng thủ công bởi Owner/Employee hoặc tự động qua luồng SePay khi đủ điều kiện; chuyển bàn giữ nguyên phiên, món và lịch sử.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại; `erd-full.dbml`/`erd-core.dbml` (và bản PlantUML fallback) đã đồng bộ schema ngày 2026-12-26. Các bảng dưới đây mô tả schema hiện tại.

## 1. `sessions`

Phiên phục vụ của một bàn.

| Cột                       | Kiểu                 | Null  | Default                       | Ghi chú                                            |
| ------------------------- | -------------------- | ----- | ----------------------------- | -------------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                         |
| `restaurant_id`           | `uuid`               | Không | —                             | FK `restaurants.id`                                |
| `table_id`                | `uuid`               | Không | —                             | FK `dining_tables.id`                              |
| `status`                  | `SessionStatus`      | Không | `OPEN` (đề xuất)              | `OPEN`, `CLOSED`                                   |
| `guest_display_name`      | `varchar(50)`        | Có    | `NULL`                        | Tên hiển thị; mặc định "Bàn X" do service đặt      |
| `payment_reference`       | `varchar(20)`        | Không | —                             | Unique; format `^SL[0-9A-F]{12}$`; dùng cho VietQR |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`                       | thời điểm mở phiên                                 |
| `opened_by_type`          | `varchar(20)`        | Không | —                             | `GUEST`/`OWNER`/`EMPLOYEE`, kèm CHECK pairing      |
| `opened_by_membership_id` | `uuid`               | Có    | `NULL`                        | FK `memberships.id`                                |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`                        | Thời điểm đóng                                     |
| `close_reason`            | `SessionCloseReason` | Có    | `NULL`                        | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED`  |
| `close_source`            | `SessionCloseSource` | Có    | `NULL`                        | `MANUAL`/`SEPAY`; bắt buộc khi `CLOSED`            |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`                        | FK `memberships.id`; bắt buộc khi nguồn `MANUAL`   |
| `close_note`              | `varchar(200)`       | Có    | `NULL`                        | bắt buộc với `VOIDED`                              |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`                       | thời điểm cập nhật                                 |

**Khóa và index**

- PK `id`; unique `payment_reference`; FK `restaurant_id`, `table_id`.
- Partial unique: `UNIQUE (table_id) WHERE status = 'OPEN'` (BR-001).
- Đã có index `(restaurant_id, status)`, `(table_id, status)` và `(restaurant_id, closed_at)`.

**Quy tắc và khoảng trống**

- Phiên mở khi khách quét QR hợp lệ trên bàn trống, hoặc Owner/Employee mở (BR-002).
- Khách quét QR khi bàn đang mở thì vào phiên đó, không tạo phiên mới (BR-003).
- Owner/Employee đóng phiên khi thu tiền thủ công hoặc ghi nhận khách bỏ về (`BR-004`); luồng SePay có thể tự ghi thu và đóng phiên (`close_source = SEPAY`) khi mọi món tính tiền đã `SERVED` và giao dịch khớp (`BR-104`–`BR-110`, `D-038`–`D-042`). Không tự đóng theo thời gian (`BR-005`).
- Đóng phiên đưa bàn về trạng thái trống (BR-006). Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`.
- Cảnh báo phiên dùng `restaurant_settings.session_warning_minutes`, mặc định 90 phút (BR-007).
- Tên hiển thị mặc định "Bàn X"; người mở đặt, nhân viên sửa, người vào sau không (BR-008, D-015).
- Chuyển bàn giữ nguyên phiên, món và lịch sử (BR-009); gộp bàn ngoài phạm vi (BR-010).
- Đã bổ sung `opened_at`/`updated_at` khi materialize; BR-007 dùng thời lượng phiên.
- Đã bổ sung `opened_by_membership_id`/`closed_by_membership_id`/`close_note`; `opened_by_type` CHECK `GUEST`/`OWNER`/`EMPLOYEE` kèm pairing.
- `payment_reference` format `^SL[0-9A-F]{12}$` đã chốt (`OQ-DB-09`) và CHECK trong migration.
- Đã có CHECK trạng thái/actor đóng và `VOIDED` cần `close_note`; `ABANDONED_UNPAID`/`VOIDED` phân biệt theo D-031/OQ-DB-14 (workflow UI `VOIDED` chưa làm).

### Đóng phiên tự động (đã triển khai)

`sessions_closed_state_check` đã được thay bằng `close_source` (`MANUAL` hoặc `SEPAY`) trong migration `20261221000000_sepay_reconciliation`. Các phiên đã đóng trước đó được điền `MANUAL`; dùng điều kiện `IS NULL`/`IS NOT NULL` tường minh để SQL không bỏ lọt nguồn trống.

- `OPEN`: nguồn, thời điểm, lý do và người đóng đều trống.
- `CLOSED`: bắt buộc có nguồn, thời điểm và lý do. Với `MANUAL`, bắt buộc người đóng cùng quán. Giữ yêu cầu ghi chú khi `VOIDED`. Điền `MANUAL` cho các phiên đã đóng trước khi áp dụng ràng buộc mới.
- `SEPAY` chỉ hợp lệ với `CLOSED`, `PAYMENT_CONFIRMED` và người đóng trống. Cùng lần ghi phải có [khoản thu tự động](schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) đúng phiên, cùng thời điểm và nguồn. Kiểm tra liên bảng trong luồng ghi thu.

Tiền khớp khi còn món chưa giao giữ phiên `OPEN`, bàn vẫn bận và tạm khóa gọi thêm (`D-040`). Trạng thái chờ thuộc về giao dịch. Lần giao món cuối kích hoạt kiểm tra lại theo `D-039`. Khi tự đóng, hủy các yêu cầu còn mở và ghi giờ đóng, để trống người đóng yêu cầu. Không dùng người đánh dấu `SERVED` làm người xác nhận tiền.

## 2. `session_table_moves`

Lịch sử chuyển bàn trong một phiên.

| Cột                      | Kiểu          | Null  | Default                       | Ghi chú               |
| ------------------------ | ------------- | ----- | ----------------------------- | --------------------- |
| `id`                     | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính            |
| `restaurant_id`          | `uuid`        | Không | —                             | FK `restaurants.id`   |
| `session_id`             | `uuid`        | Không | —                             | FK `sessions.id`      |
| `from_table_id`          | `uuid`        | Không | —                             | FK `dining_tables.id` |
| `to_table_id`            | `uuid`        | Không | —                             | FK `dining_tables.id` |
| `moved_at`               | `timestamptz` | Không | `now()` (đề xuất)             | Thời điểm chuyển      |
| `moved_by_membership_id` | `uuid`        | Không | —                             | FK `memberships.id`   |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `from_table_id`, `to_table_id`, `moved_by_membership_id`.
- Đã có index `(session_id, moved_at)`.

**Quy tắc và khoảng trống**

- Chỉ Owner/Employee chuyển bàn; bàn đích phải trống; giữ nguyên món và lịch sử (BR-009, D-016).
- Đã bổ sung `moved_by_membership_id` (FK `memberships.id`) để biết ai chuyển; chuyển bàn đã triển khai qua `PATCH /sessions/:id/table` và ghi log `session_table_moves` (PR #29).
- `from_table_id` và `to_table_id` phải cùng `restaurant_id`; FK đơn cột không tự chặn chéo tenant, service phải kiểm tra.
- Không có `reason`; chuyển bàn không yêu cầu lý do trong BR-009.

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize: `sessions.opened_at`/`opened_by_membership_id`/`closed_by_membership_id`/`close_note`/`updated_at`; CHECK actor/trạng thái đóng; `session_table_moves.moved_by_membership_id`. Migration SePay bổ sung `sessions.close_source`.
- Còn lại: các FK đơn cột không chặn chéo tenant; service phải kiểm tra. Chuyển bàn đã triển khai qua `PATCH /sessions/:id/table`, ghi `session_table_moves` và phát `session.table_moved` (PR #29).

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
