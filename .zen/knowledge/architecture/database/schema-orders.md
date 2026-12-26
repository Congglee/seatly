---
title: Schema đơn và món
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Schema đơn và món

> TL;DR: Bốn bảng cho batch gửi món, dòng món, tuỳ chọn snapshot và lịch sử trạng thái. Mỗi batch là một lần gửi, mỗi dòng món giữ snapshot tên/giá/tuỳ chọn, và mọi lần chuyển trạng thái đều ghi lịch sử.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại; `erd-full.dbml`/`erd-core.dbml` (và bản PlantUML fallback) đã đồng bộ schema ngày 2026-12-26. Các bảng dưới đây mô tả schema hiện tại.

## 1. `order_batches`

Nhóm món của một lần gửi. Batch chỉ để hiển thị, không có trạng thái riêng.

| Cột                        | Kiểu          | Null  | Default                       | Ghi chú                                                                         |
| -------------------------- | ------------- | ----- | ----------------------------- | ------------------------------------------------------------------------------- |
| `id`                       | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                                                      |
| `restaurant_id`            | `uuid`        | Không | —                             | FK `restaurants.id`                                                             |
| `session_id`               | `uuid`        | Không | —                             | FK `sessions.id`                                                                |
| `idempotency_key`          | `uuid`        | Không | —                             | Khóa chống gửi trùng; unique theo phiên trong Prisma/migration và DBML hiện tại |
| `created_by_membership_id` | `uuid`        | Có    | `NULL`                        | NULL = khách gửi; có giá trị = Employee tạo hộ                                  |
| `created_at`               | `timestamptz` | Không | `now()` (đề xuất)             | Thời điểm gửi batch                                                             |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `created_by_membership_id`.
- Đã có unique `(session_id, idempotency_key)` trong Prisma/migration để chặn hai batch giống nhau trong cùng phiên.
- Đã có index `(session_id, created_at)`.

**Quy tắc và khoảng trống**

- Mỗi lần gửi món tạo một batch; batch không có trạng thái (BR-020).
- Thiết kế cho phép Employee/Owner tạo batch thay khách với `created_by_membership_id` (BR-101, D-028); hiện luồng tạo đơn hộ chưa triển khai, mới có mở phiên hộ. Batch do khách tạo để trống cột này.
- Idempotency key dùng để chống bấm hai lần hoặc retry mạng (`OQ-10`); unique theo phiên đã có trong Prisma/migration và DBML hiện tại, có test e2e M3.
- `created_at` là mốc `submittedAt` cho công thức `due_at` của các dòng món.
- Không lưu trạng thái batch; trạng thái nằm trên từng `order_items`.

## 2. `order_items`

Dòng món trong một batch, giữ snapshot và hạn chót bếp.

| Cột              | Kiểu              | Null  | Default                       | Ghi chú                              |
| ---------------- | ----------------- | ----- | ----------------------------- | ------------------------------------ |
| `id`             | `uuid`            | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                           |
| `restaurant_id`  | `uuid`            | Không | —                             | FK `restaurants.id`                  |
| `session_id`     | `uuid`            | Không | —                             | FK `sessions.id`                     |
| `batch_id`       | `uuid`            | Không | —                             | FK `order_batches.id`                |
| `menu_item_id`   | `uuid`            | Không | —                             | FK `menu_items.id`                   |
| `name_snapshot`  | `varchar(120)`    | Không | —                             | Tên món tại thời điểm gửi            |
| `unit_price_vnd` | `integer`         | Không | —                             | Đơn giá tại thời điểm gửi            |
| `quantity`       | `integer`         | Không | `1` (đề xuất)                 | Số lượng                             |
| `note`           | `varchar(200)`    | Có    | `NULL`                        | Ghi chú của khách                    |
| `option_set_key` | `varchar(64)`     | Không | —                             | SHA-256 của tập option id đã sắp xếp |
| `status`         | `OrderItemStatus` | Không | `PENDING` (đề xuất)           | Trạng thái hiện tại                  |
| `prep_minutes`   | `integer`         | Không | —                             | Thời gian chuẩn bị snapshot          |
| `due_at`         | `timestamptz`     | Không | —                             | Hạn chót nội bộ của bếp              |
| `is_rushed`      | `boolean`         | Không | `false` (đề xuất)             | Cờ gấp do Owner/Employee đặt         |
| `created_at`     | `timestamptz`     | Không | `now()`                       | thời điểm tạo dòng món               |
| `updated_at`     | `timestamptz`     | Không | `now()`                       | thời điểm cập nhật                   |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `batch_id`, `menu_item_id`.
- Đã có partial index hàng đợi bếp: `(restaurant_id, due_at, created_at) WHERE status IN ('PENDING', 'ACCEPTED', 'PREPARING')` trong migration.
- Đã có index `(session_id, status)`, `(batch_id)`, `(menu_item_id)`.

**Check đề xuất**

- `quantity > 0`
- `unit_price_vnd >= 0`
- `prep_minutes > 0`
- `due_at` phải được tính từ `order_batches.created_at + prep_minutes + buffer`, trừ 5 phút nếu `is_rushed`; nên kiểm tra ở service.

**Quy tắc và khoảng trống**

- Mỗi dòng món lưu snapshot tên, giá, tuỳ chọn và ghi chú tại thời điểm gửi (BR-021).
- Món vào `PENDING` khi gửi; Kitchen thấy ngay (BR-022).
- Khách chỉ huỷ khi `PENDING`; sau đó chỉ Owner/Employee huỷ, có lý do (BR-023).
- Kitchen từ chối khi `PENDING`/`ACCEPTED`, có lý do; không từ chối sau `PREPARING` (BR-024).
- Chỉ chuyển theo bảng trạng thái; mọi lần chuyển ghi lịch sử (BR-025).
- Một lần chuyển chỉ thắng một lần; dùng transaction hoặc optimistic lock (BR-026).
- `READY` do Kitchen; `SERVED` do Owner/Employee (BR-027).
- Không có trạng thái `PAID` trên món; thanh toán thuộc phiên (BR-029).
- Gộp hiển thị chỉ khi cùng món + cùng tập tuỳ chọn + cùng ghi chú; dữ liệu vẫn lưu theo batch và item (BR-031).
- `due_at = submittedAt + prep_minutes + buffer`; buffer mặc định 5 phút (BR-040, D-012).
- "Đông" khi từ 20 phần món chưa xong hoặc món chờ lâu nhất quá 15 phút (BR-042); UI bếp hiện tính theo tổng `quantity` và dùng hằng số mặc định, chưa đọc cấu hình động từ `restaurant_settings`.
- ETA của khách không lưu thành cột; service tính từ `due_at`, trạng thái và `restaurant_settings.kitchen_capacity`, trả khoảng 5 phút (BR-045, BR-046).
- Cờ gấp giảm `due_at` 5 phút; Owner/Employee đặt, có lý do; Kitchen thấy nhưng không đặt (BR-044).
- Đã bổ sung `created_at`/`updated_at` trên `order_items` khi materialize; index hàng đợi dùng `created_at`.
- Đã bổ sung `note`/`actor_membership_id` trên `order_item_status_history` cho lý do từ chối/huỷ (BR-024, BR-066); xem mục 4.

## 3. `order_item_options`

Snapshot tuỳ chọn của một dòng món.

| Cột                    | Kiểu          | Null  | Default                       | Ghi chú                         |
| ---------------------- | ------------- | ----- | ----------------------------- | ------------------------------- |
| `id`                   | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                      |
| `order_item_id`        | `uuid`        | Không | —                             | FK `order_items.id`             |
| `option_id`            | `uuid`        | Không | —                             | FK `menu_options.id`            |
| `option_name_snapshot` | `varchar(80)` | Không | —                             | Tên tuỳ chọn tại thời điểm gửi  |
| `sort_order`           | `integer`     | Không | `0` (đề xuất)                 | có trong brief rev2             |
| `created_at`           | `timestamptz` | Không | `now()`                       | thời điểm tạo snapshot tuỳ chọn |

**Khóa và index**

- PK `id`; FK `order_item_id`, `option_id`.
- Đã có index `(order_item_id)` và `(option_id)`; unique `(order_item_id, option_id)` trong Prisma/migration.

**Quy tắc và khoảng trống**

- Bảng này **không có `restaurant_id`**; tenant suy ra qua `order_items` (brief rev2). Service phải join hoặc kiểm tra trước khi ghi.
- Lưu `option_id` và tên snapshot; không lưu giá vì tuỳ chọn không đổi giá (D-014, D-023).
- `sort_order` đã được bổ sung khi materialize.
- Đã có unique `(order_item_id, option_id)` trong Prisma/migration để chặn trùng.

## 4. `order_item_status_history`

Lịch sử chuyển trạng thái của dòng món.

| Cột                   | Kiểu              | Null  | Default                       | Ghi chú                                               |
| --------------------- | ----------------- | ----- | ----------------------------- | ----------------------------------------------------- |
| `id`                  | `uuid`            | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                            |
| `restaurant_id`       | `uuid`            | Không | —                             | FK `restaurants.id`                                   |
| `order_item_id`       | `uuid`            | Không | —                             | FK `order_items.id`                                   |
| `from_status`         | `OrderItemStatus` | Có    | `NULL`                        | NULL cho lần đầu                                      |
| `to_status`           | `OrderItemStatus` | Không | —                             | Trạng thái mới                                        |
| `actor_type`          | `varchar(20)`     | Không | —                             | Ai chuyển; CHECK `GUEST`/`OWNER`/`EMPLOYEE`/`KITCHEN` |
| `actor_membership_id` | `uuid`            | Có    | `NULL`                        | FK `memberships.id`, bắt buộc khi actor là staff      |
| `occurred_at`         | `timestamptz`     | Không | `now()` (đề xuất)             | Thời điểm chuyển                                      |
| `note`                | `varchar(200)`    | Có    | `NULL`                        | bắt buộc non-blank khi staff/kitchen reject/cancel    |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `order_item_id`, `actor_membership_id`.
- Đã có index `(order_item_id, occurred_at)` và `(restaurant_id, occurred_at)`.

**Quy tắc và khoảng trống**

- Mọi lần chuyển ghi from, to, actor, time, note (BR-025).
- Kitchen từ chối khi `PENDING`/`ACCEPTED`, có lý do (BR-024); huỷ món đã làm phải có lý do (BR-066).
- `actor_type` là `varchar(20)`, CHECK `GUEST`/`OWNER`/`EMPLOYEE`/`KITCHEN`; `actor_membership_id` FK tới `memberships.id` (nullable khi Guest).
- Đã bổ sung `note`/lý do và `actor_membership_id` khi materialize; đã có CHECK lý do non-blank cho staff/kitchen reject/cancel.
- Lịch sử là append-only; không update/delete. Nếu cần sửa sai, thêm bản ghi mới và giữ bản cũ.

## State machine món

| Từ                                | Sang        | Ai                     | Điều kiện                                                           |
| --------------------------------- | ----------- | ---------------------- | ------------------------------------------------------------------- |
| —                                 | `PENDING`   | Guest, Employee, Owner | Gửi món hoặc tạo hộ (BR-101; Employee/Owner tạo hộ chưa triển khai) |
| `PENDING`                         | `ACCEPTED`  | Kitchen                | Nhận làm                                                            |
| `PENDING`                         | `REJECTED`  | Kitchen                | Có lý do                                                            |
| `PENDING`                         | `CANCELLED` | Guest, Employee, Owner | Khách chỉ huỷ ở bước này                                            |
| `ACCEPTED`                        | `PREPARING` | Kitchen                | Bắt đầu làm                                                         |
| `ACCEPTED`                        | `REJECTED`  | Kitchen                | Có lý do, trước khi bắt đầu                                         |
| `ACCEPTED`                        | `CANCELLED` | Employee, Owner        | Có lý do                                                            |
| `PREPARING`                       | `READY`     | Kitchen                | Món xong                                                            |
| `PREPARING`                       | `CANCELLED` | Employee, Owner        | Có lý do; Kitchen không tự huỷ                                      |
| `READY`                           | `SERVED`    | Employee, Owner        | Đã mang ra bàn                                                      |
| `READY`                           | `CANCELLED` | Employee, Owner        | Có lý do, trường hợp hiếm                                           |
| `SERVED`, `REJECTED`, `CANCELLED` | —           | —                      | Trạng thái cuối                                                     |

## Tổng hợp khoảng trống của nhóm

- Đã xử lý khi materialize: unique idempotency theo phiên; `created_at`/`updated_at`; `note`/`actor_membership_id` trên lịch sử; `sort_order`/`created_at` và unique option trên snapshot; index hàng đợi.
- Còn lại: `order_item_options` không có `restaurant_id` (tenant suy ra qua `order_items`); các FK đơn cột không chặn chéo tenant nên service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Phiên phục vụ](./schema-sessions.md)
- [Thực đơn và bàn](./schema-menu.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
