---
title: Schema phiên phục vụ và tab thanh toán
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema phiên phục vụ và tab thanh toán

> TL;DR: Ba bảng cho phiên phục vụ bàn, tab thanh toán và lịch sử chuyển bàn. Mỗi bàn có tối đa một phiên `OPEN`; mỗi phiên có thể có nhiều tab thanh toán (`bill_tabs`) theo nhóm khách. Phiên chỉ đóng khi mọi tab đã đóng; chuyển bàn giữ nguyên phiên, mọi tab, món và lịch sử.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại. Migration `20261227000000_add_bill_tabs` thêm `bill_tabs`/`order_item_tab_moves`, gắn `tab_id` cho đơn/thanh toán/QR/yêu cầu, backfill một tab mặc định mỗi phiên cũ và bỏ `sessions.payment_reference`. Đối chiếu schema/migration/code ngày 2027-01-01; trạng thái migration đã apply trên Neon giữ snapshot cũ, chưa kiểm chứng lại.

## 1. `sessions`

Phiên phục vụ của một bàn, là đơn vị vận hành cho bếp/giao món và chuyển bàn.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                                                                               |
| ------------------------- | -------------------- | ----- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                                                                            |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                                                                                   |
| `table_id`                | `uuid`               | Không | —                   | FK `dining_tables.id`                                                                                 |
| `status`                  | `SessionStatus`      | Không | `OPEN`              | `OPEN`, `CLOSED`                                                                                      |
| `guest_display_name`      | `varchar(50)`        | Có    | `NULL`              | Tên hiển thị phiên; mặc định theo tên bàn, nhân viên được sửa                                         |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở phiên                                                                                    |
| `opened_by_type`          | `varchar(20)`        | Không | —                   | `GUEST`/`OWNER`/`EMPLOYEE`, kèm CHECK pairing                                                         |
| `opened_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`                                                                                   |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm đóng, là thời điểm tab cuối đóng                                                            |
| `close_reason`            | `SessionCloseReason` | Có    | `NULL`              | Tổng hợp: `PAYMENT_CONFIRMED` nếu có tab đã trả, ngược lại `ABANDONED_UNPAID`; `VOIDED` chưa có luồng |
| `close_source`            | `SessionCloseSource` | Có    | `NULL`              | `MANUAL`/`SEPAY`; lấy theo sự kiện đóng tab cuối cùng                                                 |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; theo tab cuối; trống khi `SEPAY`                                                 |
| `close_note`              | `varchar(200)`       | Có    | `NULL`              | Theo tab cuối; bắt buộc với `VOIDED`                                                                  |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                                                                                    |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `table_id`, `opened_by_membership_id`, `closed_by_membership_id`; quan hệ `billTabs` tới `bill_tabs`.
- Partial unique `sessions_one_open_per_table` trên `(table_id) WHERE status = 'OPEN'` (`BR-001`).
- Index `(restaurant_id, status)` (`sessions_tenant_status`), `(table_id, status)` (`sessions_table_status`), `(restaurant_id, closed_at)` (`sessions_tenant_closed_at`).
- `payment_reference` đã chuyển sang `bill_tabs` và bỏ khỏi `sessions`.

**Quy tắc và khoảng trống**

- Phiên mở khi khách quét QR hợp lệ trên bàn `ACTIVE` chưa có phiên mở, hoặc Owner/Employee mở (`BR-002`); luôn tạo kèm tab đầu tiên (mặc định `Nhóm 1`).
- Khách quét QR khi bàn đang mở thì thấy các tab đang mở để chọn tham gia hoặc tạo tab mới (`BR-003`, `BR-119`).
- Owner/Employee đóng từng tab khi thu tiền hoặc ghi nhận khách bỏ về (`BR-004`); phiên chỉ `CLOSED` khi mọi tab đã đóng (`BR-123`). Không tự đóng theo thời gian (`BR-005`).
- Đóng phiên đưa bàn về trạng thái trống (`BR-006`). Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`.
- Cảnh báo phiên dùng `restaurant_settings.session_warning_minutes`, mặc định 90 phút; service coi `elapsedMinutes >= ngưỡng` là phiên dài (`BR-007`, Observed).
- Tên phiên mặc định theo tên bàn; nhân viên được sửa (`BR-008`, `BR-120`).
- Chuyển bàn giữ nguyên phiên, toàn bộ tab, món, QR và lịch sử (`BR-009`, `BR-126`); gộp bàn ngoài phạm vi (`BR-010`).
- `ABANDONED_UNPAID`/`VOIDED` phân biệt theo `D-031`/`OQ-DB-14`; workflow UI `VOIDED` chưa làm.

### Đóng phiên tự động (đã triển khai)

`close_source` (`MANUAL` hoặc `SEPAY`) thêm trong migration `20261221000000_sepay_reconciliation`. Từ `D-047`, trạng thái/lý do thật của từng nhóm nằm trên `bill_tabs`; metadata đóng trên `sessions` chỉ là tổng hợp theo tab cuối cùng (`BR-123`).

- CHECK `sessions_closed_state_check`: `OPEN` thì nguồn, thời điểm, lý do và người đóng đều trống; `CLOSED` bắt buộc có nguồn, thời điểm và lý do. Nguồn `MANUAL` bắt buộc người đóng; nguồn `SEPAY` chỉ hợp lệ với `PAYMENT_CONFIRMED` và người đóng trống. CHECK `sessions_voided_note_check` buộc `close_note` khi `VOIDED`.
- `SEPAY` phải khớp khoản thu tự động đúng tab, cùng thời điểm và nguồn ở [khoản thu tự động](./schema-sepay-and-shifts.md#1-dữ-liệu-đối-soát-sepay); đây là kiểm tra liên bảng trong luồng ghi thu, không phải FK/CHECK.
- Tiền khớp khi còn món chưa `SERVED`: giao dịch SePay giữ `WAITING_SERVICE`, tab vẫn `OPEN` và bị khóa gọi thêm riêng tab đó; các tab khác vẫn gọi được. Giao món cuối của tab kích hoạt đối soát lại; khi tab cuối tự đóng, phiên đóng và hủy các yêu cầu còn mở của phiên (`BR-124`). Không dùng người đánh dấu `SERVED` làm người xác nhận tiền.

## 2. `bill_tabs`

Tab thanh toán thuộc một phiên, đại diện cho một nhóm khách; là đơn vị của hóa đơn, QR, mã chuyển khoản và khoản thu.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                                           |
| ------------------------- | -------------------- | ----- | ------------------- | ----------------------------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                                        |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                                               |
| `session_id`              | `uuid`               | Không | —                   | FK `sessions.id`                                                  |
| `number`                  | `integer`            | Không | —                   | Số thứ tự tăng dần trong phiên, không tái sử dụng; `> 0`          |
| `label`                   | `varchar(50)`        | Không | —                   | Nhãn nhóm; mặc định `Nhóm N`; non-blank 1–50 ký tự                |
| `payment_reference`       | `varchar(20)`        | Không | —                   | Unique; `^SL[0-9A-F]{12}$`; mã tham chiếu của tab (xem dưới bảng) |
| `status`                  | `SessionStatus`      | Không | `OPEN`              | `OPEN`, `CLOSED`                                                  |
| `opened_by_type`          | `varchar(20)`        | Không | —                   | `GUEST`/`OWNER`/`EMPLOYEE`, kèm CHECK pairing                     |
| `opened_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; `NULL` khi Guest                             |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở tab                                                  |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm đóng tab                                                |
| `close_reason`            | `SessionCloseReason` | Có    | `NULL`              | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED`                 |
| `close_source`            | `SessionCloseSource` | Có    | `NULL`              | `MANUAL`/`SEPAY`; bắt buộc khi `CLOSED`                           |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; bắt buộc khi `MANUAL`, trống khi `SEPAY`     |
| `close_note`              | `varchar(200)`       | Có    | `NULL`              | Bắt buộc với `VOIDED`                                             |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                                                |

- `payment_reference`: mã `SL` (14 ký tự) sinh một lần khi mở tab (`OQ-DB-09`), dùng tìm kiếm/đối soát và chỉ fallback cho QR legacy thiếu `transfer_code`.
- Nội dung chuyển khoản trên QR mới là `payment_qrs.transfer_code` (`SQ`, `^SQ[0-9A-F]{12}$`, unique) của từng phiên bản QR (`BR-072`, `D-047`).

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `opened_by_membership_id`, `closed_by_membership_id`.
- Unique `(session_id, number)`, `(session_id, id)`, `(restaurant_id, id)`, `payment_reference`.
- Index `(session_id, status)`, `(restaurant_id, status)`, `(restaurant_id, closed_at)`.
- CHECK `bill_tabs_number_positive`, `bill_tabs_label_check`, `bill_tabs_payment_reference_length`, `bill_tabs_payment_reference_format`, `bill_tabs_opened_actor_check`, `bill_tabs_closed_state_check`, `bill_tabs_voided_note_check`.
- `(session_id, id)` là đích composite FK `(session_id, tab_id)` của `order_items`, `payments`, `payment_qrs`, `service_requests`, chặn dữ liệu gắn tab khác phiên.

**Quy tắc**

- Mỗi phiên `OPEN` có ít nhất một tab `OPEN`; mỗi món, khoản thu, QR và `REQUEST_BILL` thuộc đúng một tab (`BR-118`, `BR-121`, `BR-122`).
- Khách không tự ghép vào tab khác; token khách gắn `sessionId` và `tabId` (`BR-119`).
- Tab đóng ngay khi thanh toán được xác nhận hoặc ghi nhận bỏ về; tab đã đóng không nhận món, đổi QR hay chuyển món (`BR-123`).
- Nhãn tab do người tạo đặt hoặc Owner/Employee sửa; người vào sau không đổi được (`BR-120`).
- `CALL_STAFF` theo phiên, tối đa một yêu cầu mở mỗi phiên; `REQUEST_BILL` theo tab, tối đa một yêu cầu mở mỗi tab. Đóng tab hủy `REQUEST_BILL` còn mở của tab; đóng phiên hủy mọi yêu cầu còn mở của phiên (`BR-125`).

> Ví dụ: phiên S có tab 1 (`Nhóm 1`) và tab 2 (`Nhóm 2`). QR mới của tab 2 dùng mã `SQ...`; mã `SL...` của tab chỉ dự phòng. Đóng tab 1 không đóng phiên khi tab 2 còn `OPEN`.

## 3. `session_table_moves`

Lịch sử chuyển bàn trong một phiên.

| Cột                      | Kiểu             | Null  | Default             | Ghi chú               |
| ------------------------ | ---------------- | ----- | ------------------- | --------------------- |
| `id`                     | `uuid`           | Không | `gen_random_uuid()` | Khóa chính            |
| `restaurant_id`          | `uuid`           | Không | —                   | FK `restaurants.id`   |
| `session_id`             | `uuid`           | Không | —                   | FK `sessions.id`      |
| `from_table_id`          | `uuid`           | Không | —                   | FK `dining_tables.id` |
| `to_table_id`            | `uuid`           | Không | —                   | FK `dining_tables.id` |
| `moved_at`               | `timestamptz(3)` | Không | `now()`             | Thời điểm chuyển      |
| `moved_by_membership_id` | `uuid`           | Không | —                   | FK `memberships.id`   |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `from_table_id`, `to_table_id`, `moved_by_membership_id`.
- Index `(session_id, moved_at)` (`session_table_moves_session_time`).
- CHECK `session_table_moves_distinct_tables`: `from_table_id <> to_table_id`.

**Quy tắc và khoảng trống**

- Chỉ Owner/Employee chuyển bàn; bàn đích phải `ACTIVE` và trống; giữ nguyên phiên, mọi tab, món, QR và lịch sử (`BR-009`, `BR-126`).
- Chuyển bàn qua `PATCH /sessions/:id/table`, ghi `session_table_moves` và phát sự kiện `session.table_moved` (Observed).
- `from_table_id` và `to_table_id` phải cùng `restaurant_id`; FK đơn cột không tự chặn chéo tenant, service phải kiểm tra.
- Không có `reason`; chuyển bàn không yêu cầu lý do.

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize/migration: timestamps và actor đóng trên `sessions`; `session_table_moves.moved_by_membership_id`; `bill_tabs`, `order_item_tab_moves`, `tab_id` trên đơn/thanh toán/QR/yêu cầu, backfill tab mặc định và composite FK `(session_id, tab_id)`.
- Còn lại: FK đơn cột không chặn chéo tenant; service phải kiểm tra. Chưa hỗ trợ chuyển một tab sang bàn trống khác, mã nhóm hay luồng `VOIDED`.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Dịch vụ, thanh toán và audit](./schema-service-payment-audit.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
