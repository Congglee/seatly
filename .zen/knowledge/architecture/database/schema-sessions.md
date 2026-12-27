---
title: Schema phiên phục vụ và tab thanh toán
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Schema phiên phục vụ và tab thanh toán

> TL;DR: Ba bảng cho phiên phục vụ bàn, tab thanh toán và lịch sử chuyển bàn. Mỗi bàn có tối đa một phiên `OPEN`; mỗi phiên có thể có nhiều tab thanh toán (`bill_tabs`) theo nhóm khách. Phiên chỉ đóng khi mọi tab đã đóng; chuyển bàn giữ nguyên phiên, mọi tab, món và lịch sử.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại. Migration `20261227000000_add_bill_tabs` thêm `bill_tabs`/`order_item_tab_moves`, gắn `tab_id` cho dữ liệu thanh toán/đơn/yêu cầu cũ và bỏ `sessions.payment_reference`. Các bảng dưới đây mô tả schema hiện tại.

## 1. `sessions`

Phiên phục vụ của một bàn, là đơn vị vận hành cho bếp/giao món và chuyển bàn.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                                                                                 |
| ------------------------- | -------------------- | ----- | ------------------- | ------------------------------------------------------------------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                                                                              |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                                                                                     |
| `table_id`                | `uuid`               | Không | —                   | FK `dining_tables.id`                                                                                   |
| `status`                  | `SessionStatus`      | Không | `OPEN`              | `OPEN`, `CLOSED`                                                                                        |
| `guest_display_name`      | `varchar(50)`        | Có    | `NULL`              | Tên hiển thị phiên; mặc định theo tên bàn, nhân viên được sửa                                           |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở phiên                                                                                      |
| `opened_by_type`          | `varchar(20)`        | Không | —                   | `GUEST`/`OWNER`/`EMPLOYEE`, kèm CHECK pairing                                                           |
| `opened_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`                                                                                     |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm đóng, là thời điểm tab cuối đóng                                                              |
| `close_reason`            | `SessionCloseReason` | Có    | `NULL`              | Tổng hợp: `PAYMENT_CONFIRMED` nếu có tab trả tiền, ngược lại `ABANDONED_UNPAID`; `VOIDED` chưa có luồng |
| `close_source`            | `SessionCloseSource` | Có    | `NULL`              | `MANUAL`/`SEPAY`; lấy theo sự kiện đóng tab cuối cùng                                                   |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; theo sự kiện đóng tab cuối cùng                                                    |
| `close_note`              | `varchar(200)`       | Có    | `NULL`              | Theo sự kiện đóng tab cuối cùng; bắt buộc với `VOIDED`                                                  |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                                                                                      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `table_id`; quan hệ `billTabs` tới `bill_tabs`.
- Partial unique: `UNIQUE (table_id) WHERE status = 'OPEN'` (BR-001).
- Index `(restaurant_id, status)`, `(table_id, status)`, `(restaurant_id, closed_at)`.
- `payment_reference` đã được chuyển sang `bill_tabs` và bỏ khỏi `sessions`.

**Quy tắc và khoảng trống**

- Phiên mở khi khách quét QR hợp lệ trên bàn trống, hoặc Owner/Employee mở (BR-002); luôn tạo kèm tab đầu tiên.
- Khách quét QR khi bàn đang mở thì thấy các tab đang mở để chọn tham gia hoặc tạo tab mới (BR-003, BR-119).
- Owner/Employee đóng từng tab khi thu tiền hoặc ghi nhận khách bỏ về (BR-004); phiên chỉ `CLOSED` khi mọi tab đã đóng. Không tự đóng theo thời gian (BR-005).
- Đóng phiên đưa bàn về trạng thái trống (BR-006). Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`.
- Cảnh báo phiên dùng `restaurant_settings.session_warning_minutes`, mặc định 90 phút (BR-007).
- Tên phiên mặc định theo tên bàn; nhân viên được sửa (BR-008, BR-120).
- Chuyển bàn giữ nguyên phiên, toàn bộ tab, món, QR và lịch sử (BR-009, BR-126); gộp bàn ngoài phạm vi (BR-010).
- Đã có CHECK trạng thái/actor đóng và `VOIDED` cần `close_note`; `ABANDONED_UNPAID`/`VOIDED` phân biệt theo D-031/OQ-DB-14 (workflow UI `VOIDED` chưa làm).

### Đóng phiên tự động (đã triển khai)

`close_source` (`MANUAL` hoặc `SEPAY`) được thêm trong migration `20261221000000_sepay_reconciliation`. Từ `D-047`, trạng thái/lý do thật của từng nhóm nằm trên `bill_tabs`; metadata đóng trên `sessions` chỉ là tổng hợp theo tab cuối cùng.

- `OPEN`: nguồn, thời điểm, lý do và người đóng đều trống.
- `CLOSED`: bắt buộc có nguồn, thời điểm và lý do. Với `MANUAL`, bắt buộc người đóng cùng quán. Giữ yêu cầu ghi chú khi `VOIDED`.
- `SEPAY` chỉ hợp lệ với `CLOSED`, `PAYMENT_CONFIRMED` và người đóng trống. Cùng lần ghi phải có [khoản thu tự động](schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) đúng tab, cùng thời điểm và nguồn. Kiểm tra liên bảng trong luồng ghi thu.
- Tiền khớp khi còn món chưa giao giữ tab/tài khoản đó ở trạng thái chờ (`WAITING_SERVICE`), không khóa các tab khác; lần giao món cuối của tab kích hoạt kiểm tra lại. Khi tab cuối tự đóng, phiên đóng và hủy các yêu cầu còn mở của phiên. Không dùng người đánh dấu `SERVED` làm người xác nhận tiền.

## 2. `bill_tabs`

Tab thanh toán thuộc một phiên, đại diện cho một nhóm khách; là đơn vị của hóa đơn, QR, mã chuyển khoản và khoản thu.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                                      |
| ------------------------- | -------------------- | ----- | ------------------- | ------------------------------------------------------------ |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                                   |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                                          |
| `session_id`              | `uuid`               | Không | —                   | FK `sessions.id`                                             |
| `number`                  | `integer`            | Không | —                   | Số thứ tự tăng tuần tự trong phiên, không tái sử dụng; `> 0` |
| `label`                   | `varchar(50)`        | Không | —                   | Nhãn nhóm; mặc định `Nhóm N`; non-blank 1–50 ký tự           |
| `payment_reference`       | `varchar(20)`        | Không | —                   | Unique; format `^SL[0-9A-F]{12}$`; dùng cho VietQR           |
| `status`                  | `SessionStatus`      | Không | `OPEN`              | `OPEN`, `CLOSED`                                             |
| `opened_by_type`          | `varchar(20)`        | Không | —                   | `GUEST`/`OWNER`/`EMPLOYEE`, kèm CHECK pairing                |
| `opened_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`                                          |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở tab                                             |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm đóng tab                                           |
| `close_reason`            | `SessionCloseReason` | Có    | `NULL`              | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED`            |
| `close_source`            | `SessionCloseSource` | Có    | `NULL`              | `MANUAL`/`SEPAY`; bắt buộc khi `CLOSED`                      |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; bắt buộc khi nguồn `MANUAL`             |
| `close_note`              | `varchar(200)`       | Có    | `NULL`              | Bắt buộc với `VOIDED`                                        |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                                           |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `opened_by_membership_id`, `closed_by_membership_id`.
- Unique `(session_id, number)`, `(session_id, id)`, `(restaurant_id, id)`, `payment_reference`.
- Index `(session_id, status)`, `(restaurant_id, status)`, `(restaurant_id, closed_at)`.
- CHECK trạng thái đóng/nguồn đóng, actor pairing, format `payment_reference`, số thứ tự dương và nhãn non-blank.

**Quy tắc**

- Mỗi phiên `OPEN` có ít nhất một tab `OPEN`; mỗi món, khoản thu, QR và `REQUEST_BILL` thuộc đúng một tab (BR-118, BR-121, BR-122).
- Khách không tự ghép vào tab khác; token khách gắn `sessionId` và `tabId` (BR-119).
- Tab đóng ngay khi thanh toán được xác nhận hoặc ghi nhận bỏ về; tab đã đóng không nhận món, đổi QR hay chuyển món (BR-123).
- Nhãn tab do người tạo đặt hoặc `Owner`/`Employee` sửa; người vào sau không đổi được (BR-120).

## 3. `session_table_moves`

Lịch sử chuyển bàn trong một phiên.

| Cột                      | Kiểu          | Null  | Default             | Ghi chú               |
| ------------------------ | ------------- | ----- | ------------------- | --------------------- |
| `id`                     | `uuid`        | Không | `gen_random_uuid()` | Khóa chính            |
| `restaurant_id`          | `uuid`        | Không | —                   | FK `restaurants.id`   |
| `session_id`             | `uuid`        | Không | —                   | FK `sessions.id`      |
| `from_table_id`          | `uuid`        | Không | —                   | FK `dining_tables.id` |
| `to_table_id`            | `uuid`        | Không | —                   | FK `dining_tables.id` |
| `moved_at`               | `timestamptz` | Không | `now()`             | Thời điểm chuyển      |
| `moved_by_membership_id` | `uuid`        | Không | —                   | FK `memberships.id`   |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `from_table_id`, `to_table_id`, `moved_by_membership_id`.
- Index `(session_id, moved_at)`.

**Quy tắc và khoảng trống**

- Chỉ Owner/Employee chuyển bàn; bàn đích phải trống; giữ nguyên phiên, mọi tab, món và lịch sử (BR-009, BR-126).
- Chuyển bàn đã triển khai qua `PATCH /sessions/:id/table`, ghi `session_table_moves` và phát `session.table_moved`.
- `from_table_id` và `to_table_id` phải cùng `restaurant_id`; FK đơn cột không tự chặn chéo tenant, service phải kiểm tra.
- Không có `reason`; chuyển bàn không yêu cầu lý do.

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize/migration: `sessions` timestamps và actor đóng; `session_table_moves.moved_by_membership_id`; `bill_tabs`, `order_item_tab_moves`, `tab_id` trên đơn/thanh toán/QR/yêu cầu và backfill tab mặc định.
- Còn lại: các FK đơn cột không chặn chéo tenant; service phải kiểm tra. Chưa hỗ trợ chuyển một tab sang bàn trống khác hoặc mã nhóm.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Dịch vụ, thanh toán và audit](./schema-service-payment-audit.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
