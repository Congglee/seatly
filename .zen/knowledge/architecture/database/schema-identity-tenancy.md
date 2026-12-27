---
title: Schema nhóm danh tính và tenant
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Schema nhóm danh tính và tenant

> TL;DR: Bảy bảng nền của hệ thống: tài khoản, refresh token, quán, cấu hình quán, hạn mức, tài khoản nhận tiền và membership. Đây là nơi xác định tenant, vai trò và các tham số vận hành mà phần còn lại của schema đọc vào. Các cột bổ sung như `password_hash`, `avatar_url`, `replaced_by_token_id`, timestamps và default/check đã được materialize trong `apps/api/prisma/schema.prisma`; DBML trong `knowledge/architecture/diagrams/` đã được đồng bộ ngày 27/12/2026 theo schema Prisma 25 bảng (gồm `bill_tabs`/`order_item_tab_moves`). Cơ chế auth dùng các bảng này được mô tả tại [Cơ chế xác thực trong web app Seatly](../architecture-authentication.md).

## Quy ước đọc bảng

- Cột **Default** ghi `—` khi DBML không nêu; ghi `Chốt` khi có nguồn trong `D-*`, `BR-*` hoặc brief rev2; ghi `Đề xuất` khi là chi tiết kỹ thuật chưa được chốt.
- `restaurant_id` là khóa tenant. Service phải lấy tenant từ membership, không tin giá trị client gửi.
- Các bảng one-to-one dùng `restaurant_id` làm khóa chính và khóa ngoại.
- Các bảng dưới cập nhật theo Prisma schema hiện tại: timestamps, defaults, partial unique và các cột bổ sung khi materialize M0/M1 (xem [schema-overview.md](./schema-overview.md)).

## 1. `users`

Tài khoản đăng nhập toàn cục, không gắn trực tiếp vào quán. Vai trò và quán nằm ở `memberships`.

| Cột             | Kiểu             | Null  | Default                       | Ghi chú                                            |
| --------------- | ---------------- | ----- | ----------------------------- | -------------------------------------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                         |
| `email`         | `varchar(254)`   | Không | —                             | Unique; service chuẩn hoá chữ thường trước khi ghi |
| `password_hash` | `varchar(255)`   | Không | —                             | Hash mật khẩu bằng `bcryptjs`; không lưu plaintext |
| `display_name`  | `varchar(100)`   | Không | —                             | Tên hiển thị                                       |
| `avatar_url`    | `text`           | Có    | `NULL`                        | URL ảnh đại diện trên UploadThing (`*.ufs.sh`)     |
| `created_at`    | `timestamptz(3)` | Không | `now()`                       | Thời điểm tạo                                      |
| `updated_at`    | `timestamptz(3)` | Không | `now()`                       | Thời điểm cập nhật                                 |

**Khóa và index**

- PK `id`; unique `email`.
- Đề xuất index `lower(email)` nếu đăng nhập không phân biệt hoa thường.

**Quan hệ**

- `users 1 — 0..1 memberships`: một user có tối đa một membership; `memberships.user_id` unique.
- `users 1 — N refresh_tokens`.

**Quy tắc và khoảng trống**

- Mỗi tài khoản nhân viên thuộc một quán và một vai trò (D-001, D-010).
- Đã materialize `password_hash`, `avatar_url`, `created_at`, `updated_at` trong `apps/api/prisma/schema.prisma`; mô hình auth M1 dùng `bcryptjs` và refresh token SHA-256 (xem [Cơ chế xác thực trong web app Seatly](../architecture-authentication.md)).
- Thay đổi tài khoản nhân viên (tên/email/vai trò/trạng thái/mật khẩu/avatar) qua `/accounts` ghi audit `MEMBERSHIP` trong cùng transaction; `Owner`/`Employee` tự cập nhật tên hiển thị và ảnh đại diện qua `PATCH /auth/me`.

## 2. `refresh_tokens`

Refresh token đã hash, có thời hạn và trạng thái thu hồi.

| Cột                    | Kiểu             | Null  | Default                       | Ghi chú                                        |
| ---------------------- | ---------------- | ----- | ----------------------------- | ---------------------------------------------- |
| `id`                   | `uuid`           | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                     |
| `user_id`              | `uuid`           | Không | —                             | FK `users.id`                                  |
| `token_hash`           | `varchar(64)`    | Không | —                             | Unique; SHA-256 hex của refresh token          |
| `expires_at`           | `timestamptz(3)` | Không | —                             | Hạn 7 ngày trượt theo lần refresh (`OQ-DB-08`) |
| `revoked_at`           | `timestamptz(3)` | Có    | `NULL`                        | Có giá trị là đã thu hồi                       |
| `replaced_by_token_id` | `uuid`           | Có    | `NULL`                        | Unique; FK self, chỉ có khi đã rotate          |
| `created_at`           | `timestamptz(3)` | Không | `now()`                       | Thời điểm phát hành token                      |

**Khóa và index**

- PK `id`; unique `token_hash`; FK `user_id`.
- Đã có index `(user_id, expires_at)` để dọn token hết hạn và kiểm tra phiên đăng nhập.
- Chưa có index riêng `(expires_at)` vì chưa có job dọn token.

**Quy tắc và khoảng trống**

- Đã chốt `OQ-DB-08`/`D-032`: access token 15 phút, refresh token 7 ngày trượt, rotation mỗi lần refresh; token cũ giữ `revoked_at` + `replaced_by_token_id` unique kèm CHECK rotation (xem [Cơ chế xác thực trong web app Seatly](../architecture-authentication.md)).
- Đã materialize `created_at`, `replaced_by_token_id` và index `(user_id, expires_at)`; chưa có job dọn token hết hạn.

## 3. `restaurants`

Quán là tenant gốc. Mọi bảng nghiệp vụ trỏ về đây qua `restaurant_id`.

| Cột          | Kiểu               | Null  | Default                       | Ghi chú                   |
| ------------ | ------------------ | ----- | ----------------------------- | ------------------------- |
| `id`         | `uuid`             | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                |
| `name`       | `varchar(120)`     | Không | —                             | Tên quán                  |
| `address`    | `varchar(240)`     | Có    | `NULL`                        | Địa chỉ                   |
| `phone`      | `varchar(20)`      | Có    | `NULL`                        | Số điện thoại             |
| `status`     | `RestaurantStatus` | Không | `ACTIVE` (đề xuất)            | `ACTIVE` hoặc `SUSPENDED` |
| `created_at` | `timestamptz(3)`   | Không | `now()`                       | Thời điểm tạo             |
| `updated_at` | `timestamptz(3)`   | Không | `now()`                       | Thời điểm cập nhật        |

**Khóa và index**

- PK `id`; chưa có index `(status)` vì chưa có danh sách quán theo trạng thái.

**Quy tắc và khoảng trống**

- Một Owner một quán (D-001) enforce bằng partial unique `memberships_one_active_owner`.
- Ai được suspend quán chưa chốt (`OQ-DB-07`); MVP không mở API/UI suspend, chỉ set qua seed/script; không có PlatformAdmin trong phạm vi.
- Thay đổi tên/địa chỉ/trạng thái nên ghi audit nếu thuộc phạm vi; hiện chưa có API suspend quán.

## 4. `restaurant_settings`

Cấu hình vận hành theo quán, quan hệ one-to-one với `restaurants`.

| Cột                       | Kiểu             | Null  | Default     | Ghi chú                                 |
| ------------------------- | ---------------- | ----- | ----------- | --------------------------------------- |
| `restaurant_id`           | `uuid`           | Không | —           | PK; FK `restaurants.id`                 |
| `kitchen_capacity`        | `integer`        | Không | `2` (chốt)  | Số món bếp làm song song; BR-046, D-013 |
| `kitchen_buffer_minutes`  | `integer`        | Không | `5` (chốt)  | Buffer cộng vào `due_at`; BR-040        |
| `crowded_item_threshold`  | `integer`        | Không | `20` (chốt) | Ngưỡng số món chưa xong; BR-042         |
| `crowded_wait_minutes`    | `integer`        | Không | `15` (chốt) | Ngưỡng món chờ lâu nhất; BR-042         |
| `session_warning_minutes` | `integer`        | Không | `90` (chốt) | Cảnh báo phiên; CHECK 1–1440            |
| `created_at`              | `timestamptz(3)` | Không | `now()`     | thời điểm tạo                           |
| `updated_at`              | `timestamptz(3)` | Không | `now()`     | thời điểm cập nhật                      |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`.
- Không cần index thêm vì truy cập theo PK.

**Check**

- `session_warning_minutes BETWEEN 1 AND 1440` (chốt trong brief rev2).
- Đề xuất: `kitchen_capacity >= 1`, `kitchen_buffer_minutes >= 0`, `crowded_item_threshold >= 1`, `crowded_wait_minutes >= 1`.

**Quy tắc và khoảng trống**

- Giá trị mặc định là điểm khởi đầu, cần kiểm chứng khi demo (`OQ-09`).
- DBML chưa ghi default; default trong bảng này lấy từ BR/D và brief rev2.
- Nếu quán chưa có row settings, service phải tạo row mặc định trong transaction khi tạo quán; chưa có quyết định riêng.

## 5. `restaurant_limits`

Hạn mức tài nguyên theo quán, quan hệ one-to-one với `restaurants`.

| Cột              | Kiểu             | Null  | Default     | Ghi chú                          |
| ---------------- | ---------------- | ----- | ----------- | -------------------------------- |
| `restaurant_id`  | `uuid`           | Không | —           | PK; FK `restaurants.id`          |
| `max_tables`     | `integer`        | Không | `30` (chốt) | Hạn mức bàn; D-017, BR-084       |
| `max_menu_items` | `integer`        | Không | `60` (chốt) | Hạn mức món; D-017, BR-084       |
| `max_staff`      | `integer`        | Không | `8` (chốt)  | Hạn mức nhân viên; D-017, BR-084 |
| `created_at`     | `timestamptz(3)` | Không | `now()`     | thời điểm tạo                    |
| `updated_at`     | `timestamptz(3)` | Không | `now()`     | thời điểm cập nhật               |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`.

**Check**

- Đề xuất: cả ba cột `> 0`.

**Quy tắc và khoảng trống**

- Hạn mức tính mục đang hoạt động: bàn khác `INACTIVE`, món khác `HIDDEN`, nhân viên `ACTIVE`; không tính Owner (BR-083).
- Chặn cứng khi tạo hoặc kích hoạt vượt trần, kiểm tra trong transaction (BR-085).
- Owner chỉ xem, không sửa (BR-084, BR-086); không có PlatformAdmin.
- DBML chưa ghi default; default lấy từ BR-084.

## 6. `restaurant_payment_accounts`

Tài khoản ngân hàng nhận tiền VietQR của quán, quan hệ one-to-one.

| Cột                   | Kiểu             | Null  | Default           | Ghi chú                       |
| --------------------- | ---------------- | ----- | ----------------- | ----------------------------- |
| `restaurant_id`       | `uuid`           | Không | —                 | PK; FK `restaurants.id`       |
| `bank_bin`            | `varchar(6)`     | Không | —                 | Mã BIN ngân hàng              |
| `account_number`      | `varchar(19)`    | Không | —                 | Số tài khoản                  |
| `account_holder_name` | `varchar(120)`   | Không | —                 | Tên chủ tài khoản             |
| `is_enabled`          | `boolean`        | Không | `false` (đề xuất) | Bật VietQR khi đã cấu hình đủ |
| `created_at`          | `timestamptz(3)` | Không | `now()`           | thời điểm tạo                 |
| `updated_at`          | `timestamptz(3)` | Không | `now()`           | thời điểm cập nhật            |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`.

**Quy tắc và khoảng trống**

- Mỗi quán cấu hình ngân hàng nhận tiền; QR sinh đúng số tiền và nội dung tham chiếu của tab thanh toán (BR-072, `D-047`); API Owner-only qua `PUT /settings/payment-account`.
- Chỉ Owner cấu hình tài khoản nhận tiền (BR-081, D-010).
- Cập nhật tài khoản nhận tiền đã ghi audit `RESTAURANT_PAYMENT_ACCOUNT` (M4); chặn thay đổi khi còn QR/giao dịch chờ báo chuyển hoặc giao dịch SePay đang chờ đối soát. Tài khoản phải khớp `SEPAY_BANK_BIN`/gateway khi bật SePay.
- `bill_tabs.payment_reference` (chuyển từ `sessions` theo `D-047`) dùng format `^SL[0-9A-F]{12}$`; mỗi phiên bản QR thanh toán của tab có thêm `transfer_code` `^SQ[0-9A-F]{12}$` (migration SePay). Các bảng đã có `created_at`/`updated_at`.

## 7. `memberships`

Gắn một user với một quán và một vai trò. Đây là nguồn tenant cho mọi request đã đăng nhập.

| Cột             | Kiểu               | Null  | Default                       | Ghi chú                        |
| --------------- | ------------------ | ----- | ----------------------------- | ------------------------------ |
| `id`            | `uuid`             | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                     |
| `user_id`       | `uuid`             | Không | —                             | Unique; FK `users.id`          |
| `restaurant_id` | `uuid`             | Không | —                             | FK `restaurants.id`            |
| `role`          | `StaffRole`        | Không | —                             | `OWNER`, `EMPLOYEE`, `KITCHEN` |
| `status`        | `MembershipStatus` | Không | `ACTIVE`                      | `ACTIVE`, `INACTIVE`           |
| `created_at`    | `timestamptz(3)`   | Không | `now()`                       | Thời điểm tạo                  |
| `updated_at`    | `timestamptz(3)`   | Không | `now()`                       | Thời điểm cập nhật             |

**Khóa và index**

- PK `id`; unique `user_id`; FK `user_id`, `restaurant_id`.
- Đã có index `(restaurant_id, role, status)` cho danh sách nhân viên và kiểm tra quyền.
- Đã có index `(restaurant_id, status)` cho truy vấn hạn mức nhân viên.

**Quy tắc và khoảng trống**

- Một user thuộc một quán và một vai trò (D-001, D-010).
- Owner toàn quyền; Employee quản lý món, bàn, QR, phiên, tab thanh toán, đơn, yêu cầu, thanh toán và chuyển món giữa các tab mở; Kitchen chỉ hàng đợi; Guest không có membership và chỉ thao tác trong tab của bàn đã vào (BR-080, BR-081, BR-121).
- Hạn mức nhân viên tính membership `ACTIVE`, không tính Owner (BR-083).
- "Một Owner một quán" đã enforce bằng partial unique `memberships_one_active_owner` trên `memberships(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`.
- Thay đổi membership thuộc audit (`AuditEntityType.MEMBERSHIP`). API/UI quản lý tài khoản nhân viên đã triển khai tại `/manage/accounts` (PR #32): tạo/sửa vai trò, đặt lại mật khẩu, ngưng/kích hoạt, avatar, hạn mức `maxStaff`, thu hồi refresh token khi cần, bảo vệ tài khoản đang đăng nhập và ràng buộc một `Owner` active.
- Đã materialize `created_at`/`updated_at` và `(restaurant_id, role, status)` + `(restaurant_id, status)` index; trạng thái mặc định `ACTIVE`.

## Tổng hợp khoảng trống của nhóm

- Auth/schema M1 đã chốt và materialize `users.password_hash`, `users.avatar_url`, `refresh_tokens.replaced_by_token_id`, rotation, partial unique Owner và timestamps; các khoảng trống còn lại là follow-up vận hành (logout revoke, rate limit IP/bộ nhớ) tại [Ghi chú follow-up review](../../../tasks/done/identity-tenant/report-auth-review-followups-2026-12-16.md).
- Đã materialize `created_at`/`updated_at` cho toàn bộ bảng nhóm này; default của `restaurant_settings`, `restaurant_limits`, `memberships.status` theo schema/reference.
- `sessions`/`bill_tabs` không thuộc nhóm này nhưng phụ thuộc membership để biết ai mở/đóng phiên hoặc tab; xem `schema-sessions.md`. Quản lý tài khoản nhân viên và quota 8 nhân viên đã được kiểm soát qua `/accounts` và `restaurant_limits.max_staff`; còn nợ follow-up vận hành auth (logout revoke, rate limit IP/bộ nhớ) như ghi ở nhóm trên.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
