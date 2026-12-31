---
title: Schema nhóm thực đơn và bàn
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema nhóm thực đơn và bàn

> TL;DR: Bốn bảng quản lý bàn, danh mục, món và tuỳ chọn. Món và bàn không bị xoá cứng; món có ba trạng thái `ACTIVE`, `SOLD_OUT`, `HIDDEN`; tuỳ chọn là danh sách phẳng gắn trực tiếp vào món và không đổi giá. Danh mục và tuỳ chọn chỉ xoá được khi chưa có dữ liệu tham chiếu.

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại; `erd-full.dbml`/`erd-core.dbml` (và bản PlantUML fallback) đồng bộ ngày 27/12/2026 theo schema Prisma 25 bảng. Đối chiếu schema/migration/code ngày 2027-01-01; trạng thái đồng bộ DBML/ERD và migration đã apply trên Neon giữ snapshot cũ, chưa kiểm chứng lại.

## 1. `dining_tables`

Bàn vật lý của quán và token QR tĩnh dùng để mở phiên hoặc chọn/tạo tab thanh toán.

| Cột             | Kiểu                | Null  | Default             | Ghi chú                      |
| --------------- | ------------------- | ----- | ------------------- | ---------------------------- |
| `id`            | `uuid`              | Không | `gen_random_uuid()` | Khóa chính                   |
| `restaurant_id` | `uuid`              | Không | —                   | FK `restaurants.id`          |
| `name`          | `varchar(40)`       | Không | —                   | Tên bàn, ví dụ "Bàn 1"       |
| `capacity`      | `integer`           | Có    | `NULL`              | Sức chứa; CHECK dương nếu có |
| `qr_token`      | `varchar(64)`       | Không | —                   | Unique; token QR tĩnh        |
| `status`        | `DiningTableStatus` | Không | `ACTIVE`            | `ACTIVE`, `INACTIVE`         |
| `created_at`    | `timestamptz(3)`    | Không | `now()`             | Thời điểm tạo                |
| `updated_at`    | `timestamptz(3)`    | Không | `now()`             | Thời điểm cập nhật           |

**Khóa và index**

- PK `id`; unique `qr_token`; FK `restaurant_id`; index `(restaurant_id, status)` (`dining_tables_tenant_status`).
- Partial unique `dining_tables_active_name` trên `(restaurant_id, lower(btrim(name))) WHERE status = 'ACTIVE'` (`D-030`); không áp dụng cho bàn `INACTIVE`.
- CHECK `dining_tables_capacity_positive`: `capacity IS NULL OR capacity > 0`.

**Quy tắc và khoảng trống**

- Không xoá cứng; chỉ chuyển `ACTIVE`/`INACTIVE` (`D-011`, `BR-030`). Chỉ Owner được đặt `INACTIVE` (`D-010`, `BR-081`); không ngưng bàn đang có phiên `OPEN` (`TableHasOpenSessionException`).
- QR tĩnh gắn bàn; khách quét lại để mở phiên hoặc chọn/tạo tab thanh toán (`D-047`).
- Token QR sinh ngẫu nhiên 24 byte dạng `base64url` (~192 bit, đủ ngưỡng 128 bit của `BR-100`), lưu `varchar(64)` (Observed).
- Chưa có endpoint xoay QR: enum `AuditAction.ROTATE_QR` có sẵn (nhãn audit "Đổi QR") nhưng API chỉ sinh QR lúc tạo bàn (Observed).
- Rủi ro QR bị quét từ xa đã được chấp nhận (`OQ-02`); không có token thiết bị (`D-024`).
- Tạo/sửa bàn ghi audit `DINING_TABLE` (`CREATE`/`UPDATE`/`STATUS_CHANGE`) (Observed).

## 2. `menu_categories`

Danh mục món, ví dụ "Khai vị", "Món chính", "Đồ uống".

| Cột             | Kiểu             | Null  | Default             | Ghi chú             |
| --------------- | ---------------- | ----- | ------------------- | ------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` | Khóa chính          |
| `restaurant_id` | `uuid`           | Không | —                   | FK `restaurants.id` |
| `name`          | `varchar(80)`    | Không | —                   | Tên danh mục        |
| `created_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm tạo       |
| `updated_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm cập nhật  |

**Khóa và index**

- PK `id`; FK `restaurant_id`; index `(restaurant_id)` (`menu_categories_tenant`).
- Chưa có `sort_order`/`is_active`.

**Quy tắc và khoảng trống**

- Cho xoá danh mục rỗng; còn món trả `409 Error.MenuCategoryNotEmpty`; không có trạng thái ẩn (Observed).
- Enum `AuditEntityType.MENU_CATEGORY` có sẵn nhưng thao tác tạo/sửa/xoá danh mục hiện chưa ghi audit (Observed).
- Tên danh mục không unique theo quán; service không chặn trùng tên (Observed).

## 3. `menu_items`

Món trong thực đơn, giữ giá và thời gian chuẩn bị dùng cho hàng đợi bếp.

| Cột             | Kiểu             | Null  | Default             | Ghi chú                                  |
| --------------- | ---------------- | ----- | ------------------- | ---------------------------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` | Khóa chính                               |
| `restaurant_id` | `uuid`           | Không | —                   | FK `restaurants.id`                      |
| `category_id`   | `uuid`           | Không | —                   | FK `menu_categories.id`                  |
| `name`          | `varchar(120)`   | Không | —                   | Tên món                                  |
| `description`   | `text`           | Có    | `NULL`              | Mô tả                                    |
| `image_url`     | `text`           | Có    | `NULL`              | URL ảnh do dịch vụ upload trả về (D-026) |
| `price_vnd`     | `integer`        | Không | —                   | Giá bán, VND                             |
| `prep_minutes`  | `integer`        | Không | —                   | Thời gian chuẩn bị, phút                 |
| `status`        | `MenuItemStatus` | Không | `ACTIVE`            | `ACTIVE`, `SOLD_OUT`, `HIDDEN`           |
| `created_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm tạo                            |
| `updated_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm cập nhật                       |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `category_id`.
- Index `(restaurant_id, status)` (`menu_items_tenant_status`) cho thực đơn đang bán; `(restaurant_id, category_id)` (`menu_items_tenant_category`) cho danh sách theo danh mục.
- CHECK `menu_items_values`: `price_vnd >= 0` và `prep_minutes > 0`.
- Tên món không unique; service không chặn trùng tên.

**Quy tắc và khoảng trống**

- Trạng thái (`D-027`): `ACTIVE` đang bán, `SOLD_OUT` tạm hết, `HIDDEN` ẩn dài hạn.
- Owner/Employee/Kitchen bật/tắt `SOLD_OUT`; chỉ Owner đặt hoặc gỡ `HIDDEN` (`D-027`, `BR-102`); vai trò khác đổi từ/đến `HIDDEN` nhận `403 Error.MenuItemVisibilityForbidden` (Observed).
- Hạn mức món tính `ACTIVE + SOLD_OUT`, không tính `HIDDEN` (`BR-083`, `BR-102`).
- Owner/Employee được tạo, sửa món và giá (`D-010`); tạo/sửa/đổi trạng thái ghi audit `MENU_ITEM` (`CREATE`/`UPDATE`/`STATUS_CHANGE`) (Observed).
- Không xoá cứng; chỉ đổi trạng thái (`D-011`, `BR-030`).
- Tên và giá món được snapshot vào `order_items` lúc gửi; bill không đọc lại `menu_items` (`BR-021`).
- `image_url` là URL ảnh trên UploadThing (`*.ufs.sh`) hoặc URL nhập tay; upload qua `POST /uploads/images` (Owner/Employee, JPG/PNG/WEBP ≤4MB), không lưu binary trong database.
- `prep_minutes` không có default nên UI/service bắt buộc nhập khi tạo món (Observed).

## 4. `menu_options`

Tuỳ chọn phẳng của món, ví dụ "Ít cay", "Không hành". Không có nhóm, không min/max, không đổi giá.

| Cột             | Kiểu             | Null  | Default             | Ghi chú                 |
| --------------- | ---------------- | ----- | ------------------- | ----------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` | Khóa chính              |
| `restaurant_id` | `uuid`           | Không | —                   | FK `restaurants.id`     |
| `menu_item_id`  | `uuid`           | Không | —                   | FK `menu_items.id`      |
| `name`          | `varchar(80)`    | Không | —                   | Tên tuỳ chọn            |
| `is_active`     | `boolean`        | Không | `true`              | Cho phép chọn hay không |
| `sort_order`    | `integer`        | Không | `0`                 | Thứ tự hiển thị         |
| `created_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm tạo           |
| `updated_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm cập nhật      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `menu_item_id`.
- Index `(menu_item_id, is_active, sort_order)` (`menu_options_item_active`) cho màn hình gọi món.
- CHECK `menu_options_sort_order`: `sort_order >= 0`.
- Tên tuỳ chọn không unique; service không chặn trùng tên.

**Quy tắc và khoảng trống**

- Tuỳ chọn phẳng gắn trực tiếp vào món; chọn nhiều; không có bảng nhóm, không min/max (`D-014`, `D-023`).
- Không đổi giá; mọi biến thể giá nằm ngoài phạm vi (`OQ-05`).
- Khi gửi món, `order_item_options` lưu `option_id` và `option_name_snapshot`; `option_set_key` là SHA-256 của tập option id đã sắp xếp (`BR-031`).
- Gộp hiển thị chỉ khi cùng món, cùng tập tuỳ chọn và cùng ghi chú (`D-014`, `BR-031`).
- Tạo/sửa/xoá tuỳ chọn ghi audit `MENU_OPTION` (Observed).
- Xoá tuỳ chọn khi chưa dùng trong `order_item_options`; đã dùng trả `409 Error.MenuOptionInUse`; có thể tắt `is_active` thay thế (Observed).

## 5. Quy ước xoá và thay thế

- Không có `DELETE` cho `menu_items` và `dining_tables`: `BR-030`/`D-011` cấm xoá cứng để bảo toàn lịch sử đơn, báo cáo; FK `Restrict` từ `order_items`/`sessions` cũng chặn xoá.
- Thay thế: món đổi `ACTIVE`/`SOLD_OUT`/`HIDDEN` (chỉ Owner được `HIDDEN`, `BR-102`); bàn đổi `ACTIVE`/`INACTIVE` (chỉ Owner; không ngưng bàn đang có phiên mở).
- `menu_categories`: `DELETE` khi rỗng, còn món trả `409 Error.MenuCategoryNotEmpty`. `menu_options`: `DELETE` khi chưa dùng trong `order_item_options`, đã dùng trả `409 Error.MenuOptionInUse`, hoặc tắt `isActive` thay thế.
- Trên web: xoá danh mục nằm trong nút `Danh mục` ở `/manage/dishes`; xoá/tắt tuỳ chọn nằm trong sheet `Chỉnh sửa món`; món và bàn chỉ có hành động trạng thái, không có nút xoá cứng.
- QR bàn là token tĩnh gắn bàn, chưa có xoá/xoay QR (Observed). Phiên phục vụ đóng khi mọi tab thanh toán đã đóng theo `D-047`, không xoá.
- Tổng hợp hành vi xoá trên API và giao diện: [Quy ước xoá dữ liệu và CRUD trong Seatly](../../product/reference-delete-behavior.md).

## Tổng hợp khoảng trống của nhóm

- Đã materialize timestamps cho cả 4 bảng, `dining_tables.capacity`, `menu_options.sort_order`, partial unique tên bàn active và các CHECK giá/prep/capacity/sort_order.
- Còn lại: `menu_categories` chưa có `sort_order`/`is_active`; tên món/danh mục/tuỳ chọn không unique; FK đơn cột không tự chặn tham chiếu chéo tenant nên service phải kiểm tra; chưa có xoay QR bàn và chưa ghi audit danh mục (Observed).

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Quy ước xoá dữ liệu và CRUD trong Seatly](../../product/reference-delete-behavior.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
