---
title: Schema nhóm danh tính và tenant
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema nhóm danh tính và tenant

> TL;DR: Bốn bảng nền danh tính và tenant: tài khoản (`users`), refresh token (`refresh_tokens`), quán (`restaurants`) và membership (`memberships`). Đây là nơi xác định tenant và vai trò cho phần còn lại của schema. Ba bảng cấu hình, hạn mức và tài khoản nhận tiền one-to-one với quán nằm ở [Schema cấu hình, hạn mức và tài khoản nhận tiền](./schema-restaurant-config.md). Cấu trúc theo `apps/api/prisma/schema.prisma` và 6 migration; sơ đồ DBML đồng bộ ngày 27/12/2026 (25 bảng, gồm `bill_tabs`/`order_item_tab_moves`). Cơ chế auth dùng các bảng này nằm ở [Cơ chế xác thực trong web app Seatly](../architecture-authentication.md). Đối chiếu code/schema/migration ngày 2027-01-01; trạng thái vận hành bên ngoài (migration đã apply trên Neon, DBML đồng bộ 27/12/2026, follow-up auth review 2026-12-20) giữ snapshot cũ, chưa kiểm chứng lại.

## Quy ước đọc bảng

- Cột **Default** lấy từ `schema.prisma`/migration; ghi `—` khi không có default.
- `restaurant_id` là khóa tenant. Service lấy tenant từ membership, không tin giá trị client gửi.
- Trạng thái trong bài là schema/code hiện tại (Observed), trừ khi dẫn `D-*`/`BR-*` (Authoritative). Xem thêm [schema-overview.md](./schema-overview.md).

## 1. `users`

Tài khoản đăng nhập toàn cục, không gắn trực tiếp vào quán. Vai trò và quán nằm ở `memberships`.

| Cột             | Kiểu             | Null  | Default             | Ghi chú                                                    |
| --------------- | ---------------- | ----- | ------------------- | ---------------------------------------------------------- |
| `id`            | `uuid`           | Không | `gen_random_uuid()` | Khóa chính                                                 |
| `email`         | `varchar(254)`   | Không | —                   | Unique; trim và chuyển chữ thường trước khi ghi            |
| `password_hash` | `varchar(255)`   | Không | —                   | Hash mật khẩu bằng `bcryptjs`; không lưu plaintext         |
| `display_name`  | `varchar(100)`   | Không | —                   | Tên hiển thị                                               |
| `avatar_url`    | `text`           | Có    | `NULL`              | URL ảnh đại diện trên UploadThing (`*.ufs.sh`, `*.ufs.io`) |
| `created_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm tạo                                              |
| `updated_at`    | `timestamptz(3)` | Không | `now()`             | Thời điểm cập nhật                                         |

**Khóa và index**

- PK `id`; unique `email`; CHECK `users_email_normalized` buộc `email = lower(btrim(email))`.
- DTO đăng nhập và tạo/sửa tài khoản đều trim và chuyển email về chữ thường; unique `email` đã đủ, không cần index `lower(email)` riêng.

**Quan hệ**

- `users 1 — 0..1 memberships`: một user có tối đa một membership (`memberships.user_id` unique).
- `users 1 — N refresh_tokens`.

**Quy tắc và khoảng trống**

- Mỗi tài khoản nhân viên thuộc một quán và một vai trò (`D-001`, `D-010`).
- Mật khẩu băm bằng `bcryptjs` (cost 10); refresh token chỉ lưu SHA-256 hex.
- Owner quản lý tài khoản qua API `/accounts` (Owner-only) và UI `/manage/accounts`: tạo/sửa tên, email, vai trò, trạng thái, avatar; đặt lại mật khẩu; ghi audit `MEMBERSHIP` trong cùng transaction.
- Owner/Employee tự sửa tên hiển thị và ảnh đại diện qua `PATCH /auth/me`.
- Owner không tự đổi vai trò/trạng thái của mình (`CannotModifyOwnAccessException`) và không thể làm quán mất Owner `ACTIVE` cuối cùng (`LastActiveOwnerException`).

## 2. `refresh_tokens`

Refresh token đã hash, có thời hạn và trạng thái thu hồi.

| Cột                    | Kiểu             | Null  | Default             | Ghi chú                                        |
| ---------------------- | ---------------- | ----- | ------------------- | ---------------------------------------------- |
| `id`                   | `uuid`           | Không | `gen_random_uuid()` | Khóa chính                                     |
| `user_id`              | `uuid`           | Không | —                   | FK `users.id`                                  |
| `token_hash`           | `varchar(64)`    | Không | —                   | Unique; SHA-256 hex của refresh token          |
| `expires_at`           | `timestamptz(3)` | Không | —                   | Hạn 7 ngày trượt theo lần refresh (`OQ-DB-08`) |
| `revoked_at`           | `timestamptz(3)` | Có    | `NULL`              | Có giá trị là đã thu hồi                       |
| `replaced_by_token_id` | `uuid`           | Có    | `NULL`              | Unique; FK self, chỉ có khi đã rotate          |
| `created_at`           | `timestamptz(3)` | Không | `now()`             | Thời điểm phát hành token                      |

**Khóa và index**

- PK `id`; unique `token_hash`; unique `replaced_by_token_id`; FK `user_id`, self-FK `replaced_by_token_id`.
- Index `(user_id, expires_at)` (`refresh_tokens_user_expiry`) để dọn token hết hạn và kiểm tra phiên đăng nhập.
- CHECK `refresh_tokens_replacement_check`: chỉ có `replaced_by_token_id` khi đã `revoked_at` và không trỏ về chính mình.

**Quy tắc và khoảng trống**

- `OQ-DB-08`/`D-032`: access token 15 phút, refresh token 7 ngày trượt, rotation mỗi lần refresh; token cũ giữ `revoked_at` + `replaced_by_token_id` (xem [Cơ chế xác thực trong web app Seatly](../architecture-authentication.md)).
- `POST /auth/logout` thu hồi refresh token theo `token_hash` và `user_id`.
- Owner đổi mật khẩu, vai trò hoặc trạng thái của tài khoản khác thì service thu hồi mọi refresh token của user đó trong cùng transaction.
- Chưa có job dọn token hết hạn (Observed).

## 3. `restaurants`

Quán là tenant gốc. Mọi bảng nghiệp vụ trỏ về đây qua `restaurant_id`.

| Cột          | Kiểu               | Null  | Default             | Ghi chú                   |
| ------------ | ------------------ | ----- | ------------------- | ------------------------- |
| `id`         | `uuid`             | Không | `gen_random_uuid()` | Khóa chính                |
| `name`       | `varchar(120)`     | Không | —                   | Tên quán                  |
| `address`    | `varchar(240)`     | Có    | `NULL`              | Địa chỉ                   |
| `phone`      | `varchar(20)`      | Có    | `NULL`              | Số điện thoại             |
| `status`     | `RestaurantStatus` | Không | `ACTIVE`            | `ACTIVE` hoặc `SUSPENDED` |
| `created_at` | `timestamptz(3)`   | Không | `now()`             | Thời điểm tạo             |
| `updated_at` | `timestamptz(3)`   | Không | `now()`             | Thời điểm cập nhật        |

**Khóa và index**

- PK `id`; chưa có index `(status)` vì chưa có danh sách quán theo trạng thái.

**Quy tắc và khoảng trống**

- Một Owner một quán (`D-001`), enforce bằng partial unique `memberships_one_active_owner`.
- `OQ-DB-07` đã chốt ngày 2026-12-16: không mở API/UI suspend quán; giữ enum `ACTIVE`/`SUSPENDED`, chỉ đặt qua seed/script; không cấp quyền này cho Owner và không có `PlatformAdmin`.
- Chưa có API đổi tên, địa chỉ hoặc trạng thái quán (Observed).

## 4. `memberships`

Gắn một user với một quán và một vai trò. Đây là nguồn tenant cho mọi request đã đăng nhập.

| Cột             | Kiểu               | Null  | Default             | Ghi chú                        |
| --------------- | ------------------ | ----- | ------------------- | ------------------------------ |
| `id`            | `uuid`             | Không | `gen_random_uuid()` | Khóa chính                     |
| `user_id`       | `uuid`             | Không | —                   | Unique; FK `users.id`          |
| `restaurant_id` | `uuid`             | Không | —                   | FK `restaurants.id`            |
| `role`          | `StaffRole`        | Không | —                   | `OWNER`, `EMPLOYEE`, `KITCHEN` |
| `status`        | `MembershipStatus` | Không | `ACTIVE`            | `ACTIVE`, `INACTIVE`           |
| `created_at`    | `timestamptz(3)`   | Không | `now()`             | Thời điểm tạo                  |
| `updated_at`    | `timestamptz(3)`   | Không | `now()`             | Thời điểm cập nhật             |

**Khóa và index**

- PK `id`; unique `user_id`; FK `user_id`, `restaurant_id`.
- Index `(restaurant_id, role, status)` (`memberships_tenant_role`) cho danh sách nhân viên và kiểm tra quyền; index `(restaurant_id, status)` (`memberships_tenant_status`) cho truy vấn hạn mức.
- Partial unique `memberships_one_active_owner` trên `(restaurant_id) WHERE role = 'OWNER' AND status = 'ACTIVE'`.

**Quy tắc và khoảng trống**

- Một user thuộc một quán và một vai trò (`D-001`, `D-010`).
- Owner toàn quyền; Employee quản lý món (kể cả giá), bàn, QR, phiên, tab, đơn, yêu cầu, thanh toán và chuyển món giữa các tab `OPEN` cùng phiên, nhưng không đặt món `HIDDEN`, không đặt bàn `INACTIVE`, không quản lý tài khoản, tiền nhận hoặc hạn mức; Kitchen xử lý hàng đợi bếp và bật/tắt `SOLD_OUT`; Guest không có membership, chỉ thao tác trong tab của bàn đã vào (`BR-080`, `BR-081`, `BR-121`).
- Hạn mức nhân viên tính membership `ACTIVE`, không tính Owner (`BR-083`); tạo hoặc kích hoạt vượt `max_staff` bị chặn trong transaction (`BR-085`); hạn mức lưu ở `restaurant_limits` ([chi tiết](./schema-restaurant-config.md#2-restaurant_limits)).
- Thay đổi membership ghi audit `AuditEntityType.MEMBERSHIP` với action `CREATE`, `UPDATE` hoặc `STATUS_CHANGE` (Observed).

## Tổng hợp khoảng trống của nhóm

- Schema/auth đã materialize; không còn khoảng trống cấu trúc trong nhóm. Chưa có job dọn refresh token hết hạn.
- Follow-up vận hành auth theo report review 2026-12-16 (cập nhật 2026-12-20, chưa kiểm chứng lại): web logout route vẫn trả `200` và xóa cookie dù backend lỗi; BFF chưa xác minh IP client cho rate limit; `LoginRateLimitGuard` dùng `Map` trong bộ nhớ, không dọn bucket. Backend `POST /auth/logout` đã thu hồi refresh token và guard giới hạn 5 lần/phút theo IP + email (Observed).
- `sessions`/`bill_tabs` phụ thuộc membership để biết ai mở/đóng; xem [schema-sessions.md](./schema-sessions.md). Quản lý tài khoản nhân viên đã nối API `/accounts`; hạn mức `max_staff` đã nối API `/settings/limits`.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Cấu hình, hạn mức và tài khoản nhận tiền](./schema-restaurant-config.md)
- [Phiên phục vụ và tab thanh toán](./schema-sessions.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
