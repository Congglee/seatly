---
title: Schema nhóm thực đơn và bàn
type: knowledge
status: active
updated: 2026-12-18
---

# Schema nhóm thực đơn và bàn

> TL;DR: Bốn bảng quản lý bàn, danh mục, món và tuỳ chọn. Món và bàn không bị xoá cứng; món có ba trạng thái `ACTIVE`, `SOLD_OUT`, `HIDDEN`; tuỳ chọn là danh sách phẳng gắn trực tiếp vào món và không đổi giá. Danh mục và tuỳ chọn chỉ xoá được khi chưa có dữ liệu tham chiếu.

Các dòng ghi **Thiếu trong DBML** là cột đã được bổ sung khi materialize ngày 2026-12-16; `apps/api/prisma/schema.prisma` là nguồn cấu trúc hiện tại, DBML giữ làm thiết kế gốc.

## 1. `dining_tables`

Bàn vật lý của quán và token QR tĩnh dùng để mở phiên.

| Cột             | Kiểu                | Null  | Default                       | Ghi chú                |
| --------------- | ------------------- | ----- | ----------------------------- | ---------------------- |
| `id`            | `uuid`              | Không | `gen_random_uuid()` (đề xuất) | Khóa chính             |
| `restaurant_id` | `uuid`              | Không | —                             | FK `restaurants.id`    |
| `name`          | `varchar(40)`       | Không | —                             | Tên bàn, ví dụ "Bàn 1" |
| `qr_token`      | `varchar(64)`       | Không | —                             | Unique; token QR tĩnh  |
| `status`        | `DiningTableStatus` | Không | `ACTIVE` (đề xuất)            | `ACTIVE`, `INACTIVE`   |

**Khóa và index**

- PK `id`; unique `qr_token`; FK `restaurant_id`.
- Đề xuất index `(restaurant_id, status)` cho danh sách bàn đang hoạt động.
- Đề xuất unique `(restaurant_id, lower(name))` nếu muốn chặn trùng tên bàn trong một quán; chưa chốt.

**Quy tắc và khoảng trống**

- Bàn không bị xoá cứng; chỉ chuyển `INACTIVE` (D-011, BR-030). Chỉ Owner được ngưng bàn (D-010, BR-081).
- QR tĩnh trên bàn; khách quét lại để vào phiên (giả định trong `open-questions-business.md`).
- Token QR tối thiểu 128 bit (BR-100); `varchar(64)` đủ chứa hex/base64url.
- Xoay QR ghi audit với `AuditAction.ROTATE_QR` và `AuditEntityType.DINING_TABLE`.
- Rủi ro QR bị quét từ xa đã được chấp nhận (`OQ-02`); không có token thiết bị (D-024).
- DBML chưa có `created_at`/`updated_at`; bổ sung nếu cần audit hoặc báo cáo.

## 2. `menu_categories`

Danh mục món, ví dụ "Khai vị", "Món chính", "Đồ uống".

| Cột             | Kiểu          | Null  | Default                       | Ghi chú             |
| --------------- | ------------- | ----- | ----------------------------- | ------------------- |
| `id`            | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính          |
| `restaurant_id` | `uuid`        | Không | —                             | FK `restaurants.id` |
| `name`          | `varchar(80)` | Không | —                             | Tên danh mục        |

**Khóa và index**

- PK `id`; FK `restaurant_id`.
- Đề xuất index `(restaurant_id)`; nếu UI cần thứ tự, bổ sung `sort_order` và index `(restaurant_id, sort_order)`.

**Quy tắc và khoảng trống**

- Chưa có `sort_order`, `is_active` hay `created_at`; DBML chỉ có ba cột.
- Chưa có quy tắc ẩn/xoá danh mục. Vì `menu_items.category_id` là FK bắt buộc, xoá cứng danh mục sẽ vướng dữ liệu lịch sử; cần chốt cách ẩn danh mục trước khi làm UI quản lý.
- Thay đổi danh mục thuộc `AuditEntityType.MENU_CATEGORY`.
- Tên danh mục chưa có unique theo quán; nếu cần, đề xuất unique `(restaurant_id, lower(name))`.

## 3. `menu_items`

Món trong thực đơn, giữ giá và thời gian chuẩn bị dùng cho hàng đợi bếp.

| Cột             | Kiểu             | Null  | Default                       | Ghi chú                                  |
| --------------- | ---------------- | ----- | ----------------------------- | ---------------------------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                               |
| `restaurant_id` | `uuid`           | Không | —                             | FK `restaurants.id`                      |
| `category_id`   | `uuid`           | Không | —                             | FK `menu_categories.id`                  |
| `name`          | `varchar(120)`   | Không | —                             | Tên món                                  |
| `description`   | `text`           | Có    | `NULL`                        | Mô tả                                    |
| `image_url`     | `text`           | Có    | `NULL`                        | URL ảnh do dịch vụ upload trả về (D-026) |
| `price_vnd`     | `integer`        | Không | —                             | Giá bán, VND                             |
| `prep_minutes`  | `integer`        | Không | —                             | Thời gian chuẩn bị, phút                 |
| `status`        | `MenuItemStatus` | Không | `ACTIVE` (đề xuất)            | `ACTIVE`, `SOLD_OUT`, `HIDDEN`           |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `category_id`.
- Đề xuất index `(restaurant_id, status)` cho thực đơn đang bán.
- Đề xuất index `(restaurant_id, category_id)` cho danh sách theo danh mục.
- Đề xuất unique `(restaurant_id, lower(name))` nếu muốn chặn trùng tên món; chưa chốt.

**Check đề xuất**

- `price_vnd >= 0`
- `prep_minutes > 0`

**Quy tắc và khoảng trống**

- `ACTIVE`: đang bán; `SOLD_OUT`: tạm hết; `HIDDEN`: ẩn khỏi thực đơn (D-027).
- Owner/Employee/Kitchen được bật/tắt `SOLD_OUT`; chỉ Owner được `HIDDEN` (D-027, BR-102).
- Hạn mức món tính `ACTIVE + SOLD_OUT`, không tính `HIDDEN` (BR-083, BR-102).
- Employee được sửa món và giá (D-010); mọi thay đổi ghi audit `MENU_ITEM`.
- Món không bị xoá cứng; chỉ đổi trạng thái (D-011, BR-030).
- Giá và tên món tại thời điểm gửi được snapshot vào `order_items`; không đọc lại `menu_items` khi dựng bill (BR-021).
- `image_url` chỉ là URL; không lưu binary trong database.
- DBML chưa có `created_at`/`updated_at`; data constraints yêu cầu timestamp cho bảng nghiệp vụ. Bổ sung trước khi materialize.
- `prep_minutes` chưa có default; UI/service phải yêu cầu nhập khi tạo món.

## 4. `menu_options`

Tuỳ chọn phẳng của món, ví dụ "Ít cay", "Không hành". Không có nhóm, không min/max, không đổi giá.

| Cột             | Kiểu          | Null  | Default                       | Ghi chú                                   |
| --------------- | ------------- | ----- | ----------------------------- | ----------------------------------------- |
| `id`            | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                |
| `restaurant_id` | `uuid`        | Không | —                             | FK `restaurants.id`                       |
| `menu_item_id`  | `uuid`        | Không | —                             | FK `menu_items.id`                        |
| `name`          | `varchar(80)` | Không | —                             | Tên tuỳ chọn                              |
| `is_active`     | `boolean`     | Không | `true` (đề xuất)              | Cho phép chọn hay không                   |
| `sort_order`    | `integer`     | Không | `0` (đề xuất)                 | **Thiếu trong DBML**, có trong brief rev2 |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `menu_item_id`.
- Đề xuất index `(menu_item_id, is_active, sort_order)` cho màn hình gọi món.
- Đề xuất unique `(menu_item_id, lower(name))` để tránh trùng tuỳ chọn; chưa chốt.

**Quy tắc và khoảng trống**

- Tuỳ chọn gắn trực tiếp vào món; không có bảng nhóm, không min/max (D-014, D-023).
- Tuỳ chọn không đổi giá; mọi biến thể giá nằm ngoài phạm vi (`OQ-05`).
- Khi gửi món, `order_item_options` lưu `option_id` và `option_name_snapshot`; `option_set_key` là SHA-256 của tập option id đã sắp xếp (BR-031).
- Gộp hiển thị chỉ khi cùng món + cùng tập tuỳ chọn + cùng ghi chú (D-014, BR-031).
- Thay đổi tuỳ chọn thuộc `AuditEntityType.MENU_OPTION`.
- `sort_order` có trong brief rev2 nhưng thiếu trong DBML; phải bổ sung khi materialize.
- Chưa có `created_at`; bổ sung nếu cần audit.

## 5. Quy ước xoá và thay thế trong M2

- Không có `DELETE` cho `menu_items` và `dining_tables`: `BR-030`/`D-011` cấm xoá cứng để bảo toàn lịch sử đơn, báo cáo; FK `Restrict` từ `order_items`/`sessions` cũng chặn xoá về mặt dữ liệu.
- Thay thế: món đổi trạng thái `ACTIVE`/`SOLD_OUT`/`HIDDEN` (chỉ Owner được `HIDDEN`, `BR-102`); bàn đổi `ACTIVE`/`INACTIVE` (chỉ Owner; không ngưng bàn đang có phiên mở).
- `menu_categories`: có `DELETE` khi danh mục rỗng; trả `409` nếu còn món. `menu_options`: có `DELETE` khi chưa dùng trong `order_item_options`; trả `409` nếu đã dùng, hoặc tắt `isActive` thay thế.
- Trên web: xoá danh mục nằm trong nút `Danh mục` ở `/manage/dishes`; xoá/tắt tuỳ chọn nằm trong sheet `Chỉnh sửa món`; món và bàn chỉ có hành động trạng thái, không có nút xoá cứng.
- QR bàn là token tĩnh gắn bàn, không có xoá/rotation ở M2; phiên phục vụ đóng theo luồng thanh toán ở M4, không xoá.

## Tổng hợp khoảng trống của nhóm

- `menu_options.sort_order` thiếu trong DBML; `menu_categories` chưa có thứ tự/trạng thái.
- `menu_items`, `menu_options`, `dining_tables`, `menu_categories` thiếu timestamp so với quy ước.
- Chưa chốt quy tắc ẩn danh mục và unique tên bàn/món/tuỳ chọn.
- Các FK đơn cột không tự chặn tham chiếu chéo tenant; service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
