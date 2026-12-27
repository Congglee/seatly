---
title: Schema đơn và món
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Schema đơn và món

> TL;DR: Năm bảng cho batch gửi món, dòng món, tuỳ chọn snapshot, lịch sử trạng thái và lịch sử chuyển tab. Mỗi batch là một lần gửi theo phiên; mỗi dòng món thuộc đúng một tab thanh toán và giữ snapshot tên/giá/tuỳ chọn; mọi lần chuyển trạng thái hoặc chuyển tab đều ghi lịch sử.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại. Từ migration `20261227000000_add_bill_tabs`, `order_items` có `tab_id` và bảng `order_item_tab_moves` lưu lịch sử chuyển món giữa các tab.

## 1. `order_batches`

Nhóm món của một lần gửi theo phiên. Batch chỉ để hiển thị, không có trạng thái riêng; sau khi chuyển món, một batch có thể chứa món của nhiều tab.

| Cột                        | Kiểu          | Null  | Default             | Ghi chú                                                          |
| -------------------------- | ------------- | ----- | ------------------- | ---------------------------------------------------------------- |
| `id`                       | `uuid`        | Không | `gen_random_uuid()` | Khóa chính                                                       |
| `restaurant_id`            | `uuid`        | Không | —                   | FK `restaurants.id`                                              |
| `session_id`               | `uuid`        | Không | —                   | FK `sessions.id`                                                 |
| `idempotency_key`          | `uuid`        | Không | —                   | Khóa chống gửi trùng; unique theo phiên                          |
| `created_by_membership_id` | `uuid`        | Có    | `NULL`              | NULL = khách gửi; có giá trị = Employee tạo hộ (chưa triển khai) |
| `created_at`               | `timestamptz` | Không | `now()`             | Thời điểm gửi batch                                              |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `created_by_membership_id`.
- Unique `(session_id, idempotency_key)` để chặn hai batch giống nhau trong cùng phiên.
- Index `(session_id, created_at)`.

**Quy tắc và khoảng trống**

- Mỗi lần gửi món tạo một batch; batch không có trạng thái (BR-020).
- Thiết kế cho phép Employee/Owner tạo batch thay khách với `created_by_membership_id` (BR-101, D-028); hiện luồng tạo đơn hộ chưa triển khai, mới có mở phiên hộ. Batch do khách tạo để trống cột này.
- Idempotency key dùng để chống bấm hai lần hoặc retry mạng (`OQ-10`); unique theo phiên đã có trong Prisma/migration và có test e2e.
- `created_at` là mốc `submittedAt` cho công thức `due_at` của các dòng món.
- Không lưu trạng thái batch; trạng thái nằm trên từng `order_items`.

## 2. `order_items`

Dòng món trong một batch, thuộc đúng một tab thanh toán, giữ snapshot và hạn chót bếp.

| Cột              | Kiểu              | Null  | Default             | Ghi chú                              |
| ---------------- | ----------------- | ----- | ------------------- | ------------------------------------ |
| `id`             | `uuid`            | Không | `gen_random_uuid()` | Khóa chính                           |
| `restaurant_id`  | `uuid`            | Không | —                   | FK `restaurants.id`                  |
| `session_id`     | `uuid`            | Không | —                   | FK `sessions.id`                     |
| `tab_id`         | `uuid`            | Không | —                   | FK `bill_tabs.id`; tab sở hữu món    |
| `batch_id`       | `uuid`            | Không | —                   | FK `order_batches.id`                |
| `menu_item_id`   | `uuid`            | Không | —                   | FK `menu_items.id`                   |
| `name_snapshot`  | `varchar(120)`    | Không | —                   | Tên món tại thời điểm gửi            |
| `unit_price_vnd` | `integer`         | Không | —                   | Đơn giá tại thời điểm gửi            |
| `quantity`       | `integer`         | Không | `1`                 | Số lượng                             |
| `note`           | `varchar(200)`    | Có    | `NULL`              | Ghi chú của khách                    |
| `option_set_key` | `varchar(64)`     | Không | —                   | SHA-256 của tập option id đã sắp xếp |
| `status`         | `OrderItemStatus` | Không | `PENDING`           | Trạng thái hiện tại                  |
| `prep_minutes`   | `integer`         | Không | —                   | Thời gian chuẩn bị snapshot          |
| `due_at`         | `timestamptz`     | Không | —                   | Hạn chót nội bộ của bếp              |
| `is_rushed`      | `boolean`         | Không | `false`             | Cờ gấp do Owner/Employee đặt         |
| `created_at`     | `timestamptz`     | Không | `now()`             | Thời điểm tạo dòng món               |
| `updated_at`     | `timestamptz`     | Không | `now()`             | Thời điểm cập nhật                   |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `tab_id`, `batch_id`, `menu_item_id`.
- FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)` để tab thuộc đúng phiên.
- Partial index hàng đợi bếp `(restaurant_id, due_at, created_at) WHERE status IN ('PENDING', 'ACCEPTED', 'PREPARING')`; index `(session_id, status)`, `(tab_id, status)`, `(batch_id)`, `(menu_item_id)`.

**Check đề xuất**

- `quantity > 0`, `unit_price_vnd >= 0`, `prep_minutes > 0`.
- `due_at = order_batches.created_at + prep_minutes + buffer` (trừ 5 phút nếu `is_rushed`) kiểm tra ở service.

**Quy tắc và khoảng trống**

- Mỗi dòng món lưu snapshot tên, giá, tuỳ chọn và ghi chú tại thời điểm gửi (BR-021).
- Món vào `PENDING` khi gửi; Kitchen thấy ngay (BR-022).
- Khách chỉ thấy và huỷ món `PENDING` thuộc tab mình; không thấy/huỷ món tab khác. Sau `PENDING`, chỉ Owner/Employee huỷ, có lý do (BR-023, BR-121).
- Owner/Employee được chuyển món hoặc cả đợt giữa hai tab `OPEN` cùng phiên; không chuyển món `CANCELLED`/`REJECTED`; ghi `order_item_tab_moves` (BR-121).
- Kitchen từ chối khi `PENDING`/`ACCEPTED`, có lý do; không từ chối sau `PREPARING` (BR-024).
- Chỉ chuyển theo bảng trạng thái; mọi lần chuyển ghi lịch sử (BR-025). Mỗi lần chuyển chỉ thắng một lần bằng transaction/optimistic lock (BR-026).
- `READY` do Kitchen; `SERVED` do Owner/Employee (BR-027).
- Không có trạng thái `PAID` trên món; thanh toán thuộc tab thanh toán của món (BR-029).
- Gộp hiển thị chỉ khi cùng món + cùng tập tuỳ chọn + cùng ghi chú; dữ liệu vẫn lưu theo batch và item (BR-031).
- `due_at = submittedAt + prep_minutes + buffer`; buffer mặc định 5 phút (BR-040, D-012).
- "Đông" khi từ 20 phần món chưa xong hoặc món chờ lâu nhất quá 15 phút (BR-042); UI bếp dùng hằng số mặc định, chưa đọc cấu hình động từ `restaurant_settings`.
- ETA của khách không lưu thành cột; service tính từ `due_at`, trạng thái và `restaurant_settings.kitchen_capacity`, trả khoảng 5 phút (BR-045, BR-046).
- Cờ gấp giảm `due_at` 5 phút; Owner/Employee đặt, có lý do; Kitchen thấy nhưng không đặt (BR-044).

## 3. `order_item_options`

Snapshot tuỳ chọn của một dòng món.

| Cột                    | Kiểu          | Null  | Default             | Ghi chú                         |
| ---------------------- | ------------- | ----- | ------------------- | ------------------------------- |
| `id`                   | `uuid`        | Không | `gen_random_uuid()` | Khóa chính                      |
| `order_item_id`        | `uuid`        | Không | —                   | FK `order_items.id`             |
| `option_id`            | `uuid`        | Không | —                   | FK `menu_options.id`            |
| `option_name_snapshot` | `varchar(80)` | Không | —                   | Tên tuỳ chọn tại thời điểm gửi  |
| `sort_order`           | `integer`     | Không | `0`                 | Thứ tự hiển thị                 |
| `created_at`           | `timestamptz` | Không | `now()`             | Thời điểm tạo snapshot tuỳ chọn |

**Khóa và index**

- PK `id`; FK `order_item_id`, `option_id`; unique `(order_item_id, option_id)`.
- Index `(order_item_id)`, `(option_id)`.

**Quy tắc và khoảng trống**

- Bảng này **không có `restaurant_id`**; tenant suy ra qua `order_items`; service phải join hoặc kiểm tra trước khi ghi.
- Lưu `option_id` và tên snapshot; không lưu giá vì tuỳ chọn không đổi giá (D-014, D-023).

## 4. `order_item_status_history`

Lịch sử chuyển trạng thái của dòng món.

| Cột                   | Kiểu              | Null  | Default             | Ghi chú                                            |
| --------------------- | ----------------- | ----- | ------------------- | -------------------------------------------------- |
| `id`                  | `uuid`            | Không | `gen_random_uuid()` | Khóa chính                                         |
| `restaurant_id`       | `uuid`            | Không | —                   | FK `restaurants.id`                                |
| `order_item_id`       | `uuid`            | Không | —                   | FK `order_items.id`                                |
| `from_status`         | `OrderItemStatus` | Có    | `NULL`              | NULL cho lần đầu                                   |
| `to_status`           | `OrderItemStatus` | Không | —                   | Trạng thái mới                                     |
| `actor_type`          | `varchar(20)`     | Không | —                   | `GUEST`/`OWNER`/`EMPLOYEE`/`KITCHEN`               |
| `actor_membership_id` | `uuid`            | Có    | `NULL`              | FK `memberships.id`, bắt buộc khi actor là staff   |
| `occurred_at`         | `timestamptz`     | Không | `now()`             | Thời điểm chuyển                                   |
| `note`                | `varchar(200)`    | Có    | `NULL`              | Bắt buộc non-blank khi staff/kitchen reject/cancel |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `order_item_id`, `actor_membership_id`.
- Index `(order_item_id, occurred_at)`, `(restaurant_id, occurred_at)`.

**Quy tắc**

- Mọi lần chuyển ghi from, to, actor, time, note (BR-025).
- Kitchen từ chối khi `PENDING`/`ACCEPTED`, có lý do (BR-024); huỷ món đã làm phải có lý do (BR-066).
- Lịch sử là append-only; không update/delete.

## 5. `order_item_tab_moves`

Lịch sử chuyển dòng món sang tab thanh toán khác trong cùng phiên.

| Cột                      | Kiểu          | Null  | Default             | Ghi chú             |
| ------------------------ | ------------- | ----- | ------------------- | ------------------- |
| `id`                     | `uuid`        | Không | `gen_random_uuid()` | Khóa chính          |
| `restaurant_id`          | `uuid`        | Không | —                   | FK `restaurants.id` |
| `order_item_id`          | `uuid`        | Không | —                   | FK `order_items.id` |
| `from_tab_id`            | `uuid`        | Không | —                   | FK `bill_tabs.id`   |
| `to_tab_id`              | `uuid`        | Không | —                   | FK `bill_tabs.id`   |
| `moved_by_membership_id` | `uuid`        | Không | —                   | FK `memberships.id` |
| `moved_at`               | `timestamptz` | Không | `now()`             | Thời điểm chuyển    |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `order_item_id`, `from_tab_id`, `to_tab_id`, `moved_by_membership_id`.
- CHECK `from_tab_id <> to_tab_id`.
- Index `(order_item_id, moved_at)`, `(restaurant_id, moved_at)`.

**Quy tắc**

- Chỉ Owner/Employee chuyển món/cả đợt giữa hai tab `OPEN` cùng phiên; tab nguồn/đích phải thuộc cùng quán (BR-121).
- Chuyển món làm đổi hóa đơn cả hai tab: vô hiệu QR còn hiệu lực và chuyển giao dịch chờ của hai tab sang `REVIEW` (BR-122).
- Lịch sử append-only; không xoá/sửa.

## State machine món

| Từ                                | Sang        | Ai                                | Điều kiện                                               |
| --------------------------------- | ----------- | --------------------------------- | ------------------------------------------------------- |
| —                                 | `PENDING`   | Guest, Employee, Owner            | Gửi món vào tab `OPEN` (BR-101; tạo hộ chưa triển khai) |
| `PENDING`                         | `ACCEPTED`  | Kitchen                           | Nhận làm                                                |
| `PENDING`                         | `REJECTED`  | Kitchen                           | Có lý do                                                |
| `PENDING`                         | `CANCELLED` | Guest (tab mình), Employee, Owner | Khách chỉ huỷ món `PENDING` thuộc tab mình              |
| `ACCEPTED`                        | `PREPARING` | Kitchen                           | Bắt đầu làm                                             |
| `ACCEPTED`                        | `REJECTED`  | Kitchen                           | Có lý do, trước khi bắt đầu                             |
| `ACCEPTED`                        | `CANCELLED` | Employee, Owner                   | Có lý do                                                |
| `PREPARING`                       | `READY`     | Kitchen                           | Món xong                                                |
| `PREPARING`                       | `CANCELLED` | Employee, Owner                   | Có lý do; Kitchen không tự huỷ                          |
| `READY`                           | `SERVED`    | Employee, Owner                   | Đã mang ra bàn                                          |
| `READY`                           | `CANCELLED` | Employee, Owner                   | Có lý do, trường hợp hiếm                               |
| `SERVED`, `REJECTED`, `CANCELLED` | —           | —                                 | Trạng thái cuối                                         |

## Tổng hợp khoảng trống của nhóm

- Đã xử lý: unique idempotency theo phiên; timestamps; lịch sử trạng thái; snapshot option; `order_items.tab_id` + composite FK; lịch sử chuyển tab.
- Còn lại: `order_item_options` không có `restaurant_id`; các FK đơn cột không chặn chéo tenant nên service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Phiên phục vụ và tab](./schema-sessions.md)
- [Thực đơn và bàn](./schema-menu.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
