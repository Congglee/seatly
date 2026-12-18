---
title: Schema phiên phục vụ
type: knowledge
status: active
updated: 2026-12-16
---

# Schema phiên phục vụ

> TL;DR: Hai bảng cho phiên và lịch sử chuyển bàn. Mỗi bàn có tối đa một phiên `OPEN`; phiên chỉ đóng bởi Owner/Employee; chuyển bàn giữ nguyên phiên, món và lịch sử.

Các dòng ghi **Thiếu trong DBML** là cột đã được bổ sung khi materialize ngày 2026-12-16; `apps/api/prisma/schema.prisma` là nguồn cấu trúc hiện tại, DBML giữ làm thiết kế gốc.

## 1. `sessions`

Phiên phục vụ của một bàn.

| Cột                  | Kiểu                 | Null  | Default                       | Ghi chú                                           |
| -------------------- | -------------------- | ----- | ----------------------------- | ------------------------------------------------- |
| `id`                 | `uuid`               | Không | `gen_random_uuid()` (đề xuất) | Khóa chính                                        |
| `restaurant_id`      | `uuid`               | Không | —                             | FK `restaurants.id`                               |
| `table_id`           | `uuid`               | Không | —                             | FK `dining_tables.id`                             |
| `status`             | `SessionStatus`      | Không | `OPEN` (đề xuất)              | `OPEN`, `CLOSED`                                  |
| `guest_display_name` | `varchar(50)`        | Có    | `NULL`                        | Tên hiển thị; mặc định "Bàn X" do service đặt     |
| `payment_reference`  | `varchar(20)`        | Không | —                             | Unique; 6–20 ký tự; dùng cho VietQR               |
| `opened_by_type`     | `varchar(20)`        | Không | —                             | Ai mở; giá trị chưa được chốt                     |
| `closed_at`          | `timestamptz`        | Có    | `NULL`                        | Thời điểm đóng                                    |
| `close_reason`       | `SessionCloseReason` | Có    | `NULL`                        | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED` |

**Khóa và index**

- PK `id`; unique `payment_reference`; FK `restaurant_id`, `table_id`.
- Partial unique: `UNIQUE (table_id) WHERE status = 'OPEN'` (BR-001).
- Đề xuất index `(restaurant_id, status)` và `(table_id, status)`.
- Đề xuất index `(restaurant_id, closed_at)` nếu báo cáo phiên theo ngày.

**Quy tắc và khoảng trống**

- Phiên mở khi khách quét QR hợp lệ trên bàn trống, hoặc Owner/Employee mở (BR-002).
- Khách quét QR khi bàn đang mở thì vào phiên đó, không tạo phiên mới (BR-003).
- Chỉ Owner/Employee đóng phiên, khi xác nhận thanh toán hoặc huỷ có lý do (BR-004); không auto-close (BR-005).
- Đóng phiên đưa bàn về trạng thái trống (BR-006). Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`.
- Cảnh báo phiên dùng `restaurant_settings.session_warning_minutes`, mặc định 90 phút (BR-007).
- Tên hiển thị mặc định "Bàn X"; người mở đặt, nhân viên sửa, người vào sau không (BR-008, D-015).
- Chuyển bàn giữ nguyên phiên, món và lịch sử (BR-009); gộp bàn ngoài phạm vi (BR-010).
- **Thiếu `opened_at`/`created_at`**: BR-007 cần thời lượng phiên; DBML chỉ có `closed_at`. Phải bổ sung trước khi materialize.
- **Thiếu `opened_by_membership_id`**: `opened_by_type` không đủ để biết nhân viên nào mở. Nếu cần audit, bổ sung FK tới `memberships.id`, nullable khi khách mở.
- `opened_by_type` là `varchar(20)`, chưa phải enum; đề xuất chốt `GUEST`/`MEMBER` hoặc `GUEST`/`OWNER`/`EMPLOYEE`.
- `payment_reference` 6–20 ký tự (brief rev2); format memo ngân hàng còn mở (`OQ-DB-09`).
- `close_reason` phải khớp `status = 'CLOSED'`; thêm CHECK hoặc service invariant khi materialize.
- `VOIDED` và `ABANDONED_UNPAID` chưa được phân biệt rõ (`OQ-DB-14`).

## 2. `session_table_moves`

Lịch sử chuyển bàn trong một phiên.

| Cột             | Kiểu          | Null  | Default                       | Ghi chú               |
| --------------- | ------------- | ----- | ----------------------------- | --------------------- |
| `id`            | `uuid`        | Không | `gen_random_uuid()` (đề xuất) | Khóa chính            |
| `restaurant_id` | `uuid`        | Không | —                             | FK `restaurants.id`   |
| `session_id`    | `uuid`        | Không | —                             | FK `sessions.id`      |
| `from_table_id` | `uuid`        | Không | —                             | FK `dining_tables.id` |
| `to_table_id`   | `uuid`        | Không | —                             | FK `dining_tables.id` |
| `moved_at`      | `timestamptz` | Không | `now()` (đề xuất)             | Thời điểm chuyển      |

**Khóa và index**

- PK `id`; FK `restaurant_id`, `session_id`, `from_table_id`, `to_table_id`.
- Đề xuất index `(session_id, moved_at)`.

**Quy tắc và khoảng trống**

- Chỉ Owner/Employee chuyển bàn; bàn đích phải trống; giữ nguyên món và lịch sử (BR-009, D-016).
- Bảng này là log nghiệp vụ, nhưng **thiếu `moved_by_membership_id`**; không biết ai chuyển. Bổ sung nếu cần audit đầy đủ.
- `from_table_id` và `to_table_id` phải cùng `restaurant_id`; FK đơn cột không tự chặn chéo tenant, service phải kiểm tra.
- Không có `reason`; chuyển bàn không yêu cầu lý do trong BR-009.

## Tổng hợp khoảng trống của nhóm

- `sessions` thiếu `opened_at`, `opened_by_membership_id`; `opened_by_type` chưa có enum/check.
- `session_table_moves` thiếu người thực hiện.
- Các FK đơn cột không chặn chéo tenant; service phải kiểm tra.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Quan hệ](./schema-relationships.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
