---
title: Schema cấu hình, hạn mức và tài khoản nhận tiền
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema cấu hình, hạn mức và tài khoản nhận tiền

> TL;DR: Ba bảng cấu hình, hạn mức và tài khoản nhận tiền của quán: `restaurant_settings`, `restaurant_limits`, `restaurant_payment_accounts`. Cả ba đều one-to-one với `restaurants` qua `restaurant_id` làm PK và FK; thông tin user, membership và vai trò nằm ở [Schema nhóm danh tính và tenant](./schema-identity-tenancy.md).

Cấu trúc theo `apps/api/prisma/schema.prisma` và 6 migration; đối chiếu code/schema/migration ngày 2027-01-01. Trạng thái vận hành bên ngoài (migration đã apply trên Neon, DBML đồng bộ 27/12/2026) giữ snapshot cũ, chưa kiểm chứng lại.

## Quy ước đọc bảng

- Cột **Default** lấy từ `schema.prisma`/migration; ghi `—` khi không có default.
- Cả ba bảng one-to-one dùng `restaurant_id` làm khóa chính và khóa ngoại tới `restaurants.id`.
- `restaurant_id` là khóa tenant. Service lấy tenant từ membership, không tin giá trị client gửi.
- Trạng thái trong bài là schema/code hiện tại (Observed), trừ khi dẫn `D-*`/`BR-*` (Authoritative). Xem thêm [schema-overview.md](./schema-overview.md).

## 1. `restaurant_settings`

Cấu hình vận hành theo quán, quan hệ one-to-one với `restaurants`.

| Cột                       | Kiểu             | Null  | Default | Ghi chú                                 |
| ------------------------- | ---------------- | ----- | ------- | --------------------------------------- |
| `restaurant_id`           | `uuid`           | Không | —       | PK; FK `restaurants.id`                 |
| `kitchen_capacity`        | `integer`        | Không | `2`     | Số món bếp làm song song; BR-046, D-013 |
| `kitchen_buffer_minutes`  | `integer`        | Không | `5`     | Buffer cộng vào `due_at`; BR-040        |
| `crowded_item_threshold`  | `integer`        | Không | `20`    | Ngưỡng số món chưa xong; BR-042         |
| `crowded_wait_minutes`    | `integer`        | Không | `15`    | Ngưỡng món chờ lâu nhất; BR-042         |
| `session_warning_minutes` | `integer`        | Không | `90`    | Cảnh báo phiên; CHECK 1–1440            |
| `created_at`              | `timestamptz(3)` | Không | `now()` | Thời điểm tạo                           |
| `updated_at`              | `timestamptz(3)` | Không | `now()` | Thời điểm cập nhật                      |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`; truy cập theo PK nên không cần index thêm.

**Check**

- `restaurant_settings_session_warning_range`: `session_warning_minutes BETWEEN 1 AND 1440`.
- `restaurant_settings_ranges`: `kitchen_capacity >= 1`, `kitchen_buffer_minutes >= 0`, `crowded_item_threshold >= 1`, `crowded_wait_minutes >= 1`.

**Quy tắc và khoảng trống**

- Giá trị mặc định là điểm khởi đầu, cần kiểm chứng khi demo (`OQ-09`).
- Chưa có API/UI sửa các ngưỡng này; service đọc fallback mặc định nếu thiếu row và seed tạo sẵn row cho từng quán (Observed).

## 2. `restaurant_limits`

Hạn mức tài nguyên theo quán, quan hệ one-to-one với `restaurants`.

| Cột              | Kiểu             | Null  | Default | Ghi chú                          |
| ---------------- | ---------------- | ----- | ------- | -------------------------------- |
| `restaurant_id`  | `uuid`           | Không | —       | PK; FK `restaurants.id`          |
| `max_tables`     | `integer`        | Không | `30`    | Hạn mức bàn; D-017, BR-084       |
| `max_menu_items` | `integer`        | Không | `60`    | Hạn mức món; D-017, BR-084       |
| `max_staff`      | `integer`        | Không | `8`     | Hạn mức nhân viên; D-017, BR-084 |
| `created_at`     | `timestamptz(3)` | Không | `now()` | Thời điểm tạo                    |
| `updated_at`     | `timestamptz(3)` | Không | `now()` | Thời điểm cập nhật               |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`.

**Check**

- `restaurant_limits_positive`: cả ba cột `> 0`.

**Quy tắc và khoảng trống**

- Hạn mức tính mục đang hoạt động: bàn khác `INACTIVE`, món khác `HIDDEN`, nhân viên `ACTIVE`; không tính Owner (`BR-083`).
- Chặn cứng khi tạo hoặc kích hoạt vượt trần, kiểm tra trong transaction (`BR-085`).
- Owner chỉ xem, không sửa (`BR-084`, `BR-086`); không có PlatformAdmin.

## 3. `restaurant_payment_accounts`

Tài khoản ngân hàng nhận tiền VietQR của quán, quan hệ one-to-one.

| Cột                   | Kiểu             | Null  | Default | Ghi chú                       |
| --------------------- | ---------------- | ----- | ------- | ----------------------------- |
| `restaurant_id`       | `uuid`           | Không | —       | PK; FK `restaurants.id`       |
| `bank_bin`            | `varchar(6)`     | Không | —       | Mã BIN ngân hàng              |
| `account_number`      | `varchar(19)`    | Không | —       | Số tài khoản                  |
| `account_holder_name` | `varchar(120)`   | Không | —       | Tên chủ tài khoản             |
| `is_enabled`          | `boolean`        | Không | `false` | Bật VietQR khi đã cấu hình đủ |
| `created_at`          | `timestamptz(3)` | Không | `now()` | Thời điểm tạo                 |
| `updated_at`          | `timestamptz(3)` | Không | `now()` | Thời điểm cập nhật            |

**Khóa và index**

- PK `restaurant_id`; FK `restaurant_id` → `restaurants.id`.

**Quy tắc và khoảng trống**

- Chỉ Owner cấu hình qua `PUT /settings/payment-account` (`BR-081`, `D-010`).
- QR sinh đúng số tiền và nội dung chuyển khoản là `transfer_code` (`SQ`) của phiên bản QR; QR legacy thiếu `transfer_code` mới fallback `payment_reference` (`SL`) của tab (`BR-072`, `D-047`).
- Đổi cấu hình tài khoản bị chặn khi còn QR của tab/phiên đang mở có `transfer_reported_at` (`PAYMENT_QR_TRANSFER_PENDING`) hoặc giao dịch SePay `WAITING_SERVICE`/`REVIEW` của tab/phiên đang mở (`PAYMENT_UNDER_REVIEW`); khi đổi, mọi QR còn hiệu lực của quán bị vô hiệu (Observed).
- Chưa ghi audit `RESTAURANT_PAYMENT_ACCOUNT` dù enum có sẵn (Observed).
- Khi bật SePay, webhook chỉ khớp khi `bank_bin` trùng `SEPAY_BANK_BIN` và gateway trùng cấu hình (`SEPAY_GATEWAY`/`SEPAY_EXPECTED_GATEWAY`); lệch trả `REVIEW` (`ACCOUNT_CONFIG_MISMATCH`/`ACCOUNT_MISMATCH`). API cập nhật chưa tự kiểm tra trước các điều kiện này (Observed).
- `bill_tabs.payment_reference` (`SL`, `^SL[0-9A-F]{12}$`) chuyển từ `sessions` sang `bill_tabs` ở migration `20261227000000_add_bill_tabs` (định dạng đã có từ `20261216000000_init`); `payment_qrs.transfer_code` (`SQ`, `^SQ[0-9A-F]{12}$`) và `bill_fingerprint` thêm ở migration `20261221000000_sepay_reconciliation`. Chi tiết cột `bill_tabs.payment_reference` ở [schema-sessions.md](./schema-sessions.md); chi tiết cột `payment_qrs` ở [schema-service-payment-audit.md](./schema-service-payment-audit.md#3-payment_qrs).

## Tổng hợp khoảng trống của nhóm

- Đã có đủ cấu trúc cho cả ba bảng: PK = FK `restaurant_id`, default và CHECK cho `restaurant_settings`/`restaurant_limits`, tài khoản nhận tiền VietQR/SePay.
- Chưa có API/UI sửa `restaurant_settings` (service đọc fallback mặc định nếu thiếu row; seed tạo sẵn row; giá trị mặc định cần kiểm chứng khi demo, `OQ-09`); `restaurant_limits` chỉ đọc, Owner không sửa (`BR-084`, `BR-086`); chưa ghi audit `RESTAURANT_PAYMENT_ACCOUNT` dù enum có sẵn (Observed).
- API cập nhật tài khoản nhận tiền chưa tự kiểm tra khớp `SEPAY_BANK_BIN`/gateway trước khi lưu; lệch cấu hình chỉ được phát hiện khi webhook SePay khớp (`ACCOUNT_CONFIG_MISMATCH`/`ACCOUNT_MISMATCH`) (Observed).

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Schema nhóm danh tính và tenant](./schema-identity-tenancy.md)
- [Dịch vụ, thanh toán và audit](./schema-service-payment-audit.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
