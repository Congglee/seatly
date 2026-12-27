---
title: Quy tắc nghiệp vụ gắn với schema
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Quy tắc nghiệp vụ gắn với schema

> TL;DR: Bảng này nối mã `D-*`/`BR-*` với bảng, cột và tầng thực thi. Dùng nó khi viết service, migration hoặc test: quy tắc nào enforce ở DB, quy tắc nào ở service, và quy tắc nào chỉ là invariant cần kiểm thử.

## 1. Cách đọc

- **DB**: nên enforce bằng unique, partial unique, FK hoặc check.
- **Service**: cần transaction, kiểm tra quyền, kiểm tra tenant hoặc state machine.
- **Test**: invariant không enforce được ở DB, phải có integration test.
- Mã `BR-*` đầy đủ nằm trong [rules-business-rules.md](../../domain/rules-business-rules.md); tài liệu này chỉ lọc phần liên quan schema.

## 2. State machine

### 2.1. Phiên

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> CLOSED: PAYMENT_CONFIRMED (MANUAL/SEPAY)
    OPEN --> CLOSED: ABANDONED_UNPAID
    OPEN --> CLOSED: VOIDED
    CLOSED --> [*]
```

- Owner/Employee đóng thủ công; luồng SePay tự động ghi thu và đóng với `close_source = SEPAY` khi đủ điều kiện `BR-104`–`BR-110`; không auto-close theo thời gian (BR-004, BR-005).
- Đóng phiên đưa bàn về trống (BR-006).
- `VOIDED` và `ABANDONED_UNPAID` đã phân biệt theo D-031/OQ-DB-14: khách bỏ về vs nhân viên huỷ phiên lỗi; đóng thủ công lưu `closed_by_membership_id` và `close_note`, đóng tự động để trống người đóng.

### 2.2. Món

```mermaid
stateDiagram-v2
    [*] --> PENDING: Guest gửi món (tạo hộ chưa triển khai)
    PENDING --> ACCEPTED: Kitchen nhận
    PENDING --> REJECTED: Kitchen từ chối
    PENDING --> CANCELLED: Guest/Employee/Owner huỷ
    ACCEPTED --> PREPARING: Kitchen bắt đầu
    ACCEPTED --> REJECTED: Kitchen từ chối
    ACCEPTED --> CANCELLED: Employee/Owner huỷ
    PREPARING --> READY: Kitchen xong
    PREPARING --> CANCELLED: Employee/Owner huỷ
    READY --> SERVED: Employee/Owner bưng
    READY --> CANCELLED: Employee/Owner huỷ
    SERVED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

- `SERVED`, `REJECTED`, `CANCELLED` là trạng thái cuối (BR-025).
- Mọi lần chuyển ghi `order_item_status_history` (BR-025).
- Một lần chuyển chỉ thắng một lần; dùng transaction hoặc optimistic lock (BR-026).
- `READY` do Kitchen; `SERVED` do Owner/Employee (BR-027).
- Không có trạng thái `PAID` trên món (BR-029).
- Hiện chỉ Guest gửi batch/order; luồng Employee/Owner tạo đơn hộ (BR-101) chưa triển khai (mục `P`).

### 2.3. Yêu cầu từ khách

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ACKNOWLEDGED: Nhân viên nhận
    PENDING --> CANCELLED: Khách huỷ
    ACKNOWLEDGED --> DONE: Xong
    ACKNOWLEDGED --> CANCELLED: Owner/Employee đóng
    DONE --> [*]
    CANCELLED --> [*]
```

- Mỗi phiên tối đa một `CALL_STAFF` mở; mỗi tab tối đa một `REQUEST_BILL` mở (BR-057, BR-125).
- Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng (BR-058).

## 3. Invariant cấp schema

| Invariant                             | Bảng/cột                                                                                         | Tầng enforce                | Proof                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------ |
| Một phiên mở mỗi bàn                  | `sessions(table_id) WHERE status = 'OPEN'`                                                       | DB partial unique + service | Mở phiên thứ hai bị từ chối                |
| Một khoản thanh toán mỗi tab          | `payments.tab_id` unique                                                                         | DB + service                | Xác nhận lần hai trên tab bị từ chối       |
| Một tab mở tối thiểu mỗi phiên mở     | `bill_tabs(session_id)`, service kiểm tra khi đóng tab                                           | DB FK + service             | Phiên chỉ đóng khi tab cuối đóng           |
| Một yêu cầu mở theo phiên/tab         | `service_requests` partial unique `(session_id)` cho `CALL_STAFF`, `(tab_id)` cho `REQUEST_BILL` | DB partial unique + service | Bấm lại không tạo bản ghi mới              |
| Idempotency gửi món                   | `order_batches(session_id, idempotency_key)`                                                     | DB unique + service         | Retry không tạo batch mới                  |
| Không xoá cứng món/bàn                | `menu_items.status`, `dining_tables.status`                                                      | API + DB                    | Không có endpoint xoá                      |
| Snapshot món                          | `order_items.name_snapshot`, `unit_price_vnd`, `order_item_options.option_name_snapshot`         | Service                     | Bill không đổi khi giá món đổi             |
| Cô lập tenant                         | `restaurant_id` trên bảng nghiệp vụ                                                              | Service + integration test  | A không đọc/ghi dữ liệu B                  |
| Quota đang hoạt động                  | `restaurant_limits`, trạng thái bảng/món/membership                                              | Service transaction         | Tạo vượt trần bị chặn                      |
| QR còn hiệu lực                       | `payment_qrs.invalidated_at` theo `tab_id`                                                       | Service + partial unique    | Bill tab đổi thì QR tab đó không dùng được |
| Mã QR duy nhất theo phiên bản         | `payment_qrs.transfer_code`, `bill_fingerprint`                                                  | DB unique + service         | Không ghép nhầm QR cũ cùng số tiền         |
| Một khoản thu cho một giao dịch SePay | `payments.sepay_transaction_id` unique + CHECK nguồn                                             | DB + service                | Gửi lại webhook không ghi thu lần hai      |
| Chống trùng giao dịch ngân hàng       | `sepay_transactions.provider_transaction_id` unique                                              | DB + service                | Cùng `id` SePay không tạo giao dịch mới    |
| Một ca thu ngân mở mỗi quán           | `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`                                            | DB partial unique + service | Mở ca thứ hai bị từ chối                   |
| Tài khoản/trạng thái ca khớp          | `cashier_shifts_totals_match`, `cashier_shifts_state_check`                                      | DB CHECK + service          | Chốt ca thiếu số/lý do bị từ chối          |

## 4. Ánh xạ rule → schema

### 4.1. Phiên

| Rule           | Bảng/cột                                                                           | Ghi chú                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| BR-001         | `sessions.table_id`, `status`                                                      | Partial unique `OPEN`; mỗi phiên có thể có nhiều tab                                                                            |
| BR-002, BR-003 | `sessions.status`, `bill_tabs`, `dining_tables.qr_token`                           | Bàn trống mở phiên + tab đầu; bàn đang mở thì chọn/tạo tab                                                                      |
| BR-004, BR-005 | `sessions.status`, `bill_tabs.status`, `closed_at`, `close_reason`, `close_source` | Tab đóng thủ công/tự động; phiên đóng khi tab cuối đóng; metadata phiên tổng hợp theo tab cuối; không auto-close theo thời gian |
| BR-006         | `sessions.status`                                                                  | Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`                                    |
| BR-007         | `restaurant_settings.session_warning_minutes`                                      | Cảnh báo khi vượt ngưỡng                                                                                                        |
| BR-008         | `sessions.guest_display_name`, `bill_tabs.label`                                   | Tên phiên mặc định theo bàn; nhãn tab mặc định `Nhóm N`, người tạo/nhân viên sửa                                                |
| BR-009         | `session_table_moves`                                                              | Giữ nguyên phiên, mọi tab, món và lịch sử                                                                                       |
| BR-010         | —                                                                                  | Gộp bàn ngoài phạm vi                                                                                                           |

### 4.2. Đơn và món

| Rule   | Bảng/cột                                                                                         | Ghi chú                                        |
| ------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| BR-020 | `order_batches`                                                                                  | Mỗi lần gửi một batch; không trạng thái batch  |
| BR-021 | `order_items.name_snapshot`, `unit_price_vnd`, `note`, `order_item_options.option_name_snapshot` | Snapshot tại thời điểm gửi                     |
| BR-022 | `order_items.status`                                                                             | Mặc định `PENDING`                             |
| BR-023 | `order_items.status`, `order_item_status_history`                                                | Khách chỉ huỷ `PENDING`                        |
| BR-024 | `order_item_status_history.note` (đã bổ sung)                                                    | Kitchen từ chối có lý do                       |
| BR-025 | `order_item_status_history`                                                                      | from, to, actor, time, note                    |
| BR-026 | `order_items.status`                                                                             | Transaction/optimistic lock                    |
| BR-027 | `order_items.status`                                                                             | `READY`/`SERVED`                               |
| BR-028 | `memberships.role`                                                                               | Owner làm được mọi bước                        |
| BR-029 | `order_items.tab_id`                                                                             | Không có `PAID` trên món; thanh toán thuộc tab |
| BR-030 | `menu_items.status`, `dining_tables.status`                                                      | Không xoá cứng                                 |
| BR-031 | `order_items.option_set_key`, `note`                                                             | Gộp hiển thị theo món + tuỳ chọn + ghi chú     |
| BR-101 | `order_batches.created_by_membership_id`                                                         | Employee tạo hộ; NULL = khách                  |
| BR-102 | `menu_items.status`                                                                              | `ACTIVE`, `SOLD_OUT`, `HIDDEN`; quota          |

### 4.3. Bếp

| Rule   | Bảng/cột                                                             | Ghi chú                                               |
| ------ | -------------------------------------------------------------------- | ----------------------------------------------------- |
| BR-040 | `order_items.due_at`, `prep_minutes`, `order_batches.created_at`     | `dueAt = submittedAt + prep + buffer`                 |
| BR-041 | `order_items.due_at`, `order_batches.created_at`                     | Sắp theo `due_at`, tie-break theo thời điểm gửi batch |
| BR-042 | `restaurant_settings.crowded_item_threshold`, `crowded_wait_minutes` | Ngưỡng đông                                           |
| BR-043 | `order_items.due_at`                                                 | Nhãn sắp trễ/trễ                                      |
| BR-044 | `order_items.is_rushed`, `due_at`                                    | Cờ gấp; giảm 5 phút                                   |
| BR-045 | `order_items.due_at`, `status`                                       | ETA khoảng 5 phút                                     |
| BR-046 | `restaurant_settings.kitchen_capacity`                               | Capacity mặc định 2                                   |
| BR-047 | `order_items.status`                                                 | Kitchen chỉ thấy hàng đợi                             |

### 4.4. Yêu cầu, thanh toán, quyền

| Rule           | Bảng/cột                                                                             | Ghi chú                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| BR-055..BR-059 | `service_requests`                                                                   | `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab, partial unique tương ứng                                             |
| BR-065         | `order_items.status`, `order_items.tab_id`                                           | Bill tab gồm món chưa `CANCELLED`/`REJECTED` của tab                                                                   |
| BR-066         | `order_item_status_history`                                                          | Giao món/chuyển trạng thái ghi lịch sử; huỷ có lý do                                                                   |
| BR-067, BR-068 | `payments.tab_id`                                                                    | Một khoản/tab; Owner/Employee xác nhận                                                                                 |
| BR-069         | `payments.amount_received_vnd`, `reconciliation`, `reconciliation_note`              | Thiếu/thừa; lý do bắt buộc                                                                                             |
| BR-070         | `bill_tabs.status`, `sessions.status`, `payments.confirmed_at`                       | Thanh toán đóng tab; phiên đóng khi tab cuối đóng                                                                      |
| BR-071         | `bill_tabs.close_reason`, `payments`                                                 | Khách bỏ về theo tab; báo cáo tách theo tab                                                                            |
| BR-072         | `payment_qrs`, `restaurant_payment_accounts`                                         | QR theo số tiền/memo của tab                                                                                           |
| BR-073         | `payments.confirmed_at`, `amount_received_vnd`                                       | Doanh thu tại xác nhận, cộng theo từng Payment                                                                         |
| BR-080..BR-086 | `memberships`, `restaurant_limits`                                                   | Quyền và hạn mức                                                                                                       |
| BR-103         | `order_item_status_history`                                                          | Hao hụt suy ra từ lịch sử                                                                                              |
| BR-104..BR-112 | `sepay_transactions`, `payment_qrs`, `payments`, `bill_tabs`, `sessions`             | Xác thực webhook, chống trùng, chờ giao/khóa gọi thêm theo tab, tự hoàn tất, quyền owner; CHECK nguồn `MANUAL`/`SEPAY` |
| BR-118..BR-127 | `bill_tabs`, `order_items.tab_id`, `order_item_tab_moves`, `service_requests.tab_id` | Nhiều tab trên một phiên, quyền khách theo tab, chuyển món/cả đợt, đóng tab/phiên, báo cáo theo Payment/tab            |
| BR-113         | `payments`, `payment_qrs`, `sepay_transactions`                                      | Sổ đối soát chỉ đọc cho Owner                                                                                          |
| BR-114..BR-117 | `cashier_shifts`, `payments.confirmed_at`                                            | Ca chung, snapshot doanh thu, cảnh báo SePay chờ, quá hạn và breakdown ngày                                            |

## 5. Ma trận quyền

| Hành động                           | Owner           | Employee        | Kitchen       | Guest                         |
| ----------------------------------- | --------------- | --------------- | ------------- | ----------------------------- |
| Quản lý món, giá, tuỳ chọn          | Có              | Có              | Không         | Không                         |
| Bật/tắt `SOLD_OUT`                  | Có              | Có              | Có            | Không                         |
| Đặt `HIDDEN`                        | Có              | Không           | Không         | Không                         |
| Quản lý bàn/QR                      | Có              | Có              | Không         | Không                         |
| Ngưng bàn/món                       | Có              | Không           | Không         | Không                         |
| Mở phiên / chọn hoặc tạo tab (QR)   | Có              | Có              | Không         | Có (QR bàn)                   |
| Tạo/đổi tên nhóm thanh toán         | Có              | Có              | Không         | Tạo tab mới, đặt nhãn ban đầu |
| Đóng tab / đóng phiên tổng hợp      | Có              | Có              | Không         | Không                         |
| Chuyển món/cả đợt giữa tab mở       | Có              | Có              | Không         | Không                         |
| Chuyển bàn                          | Có              | Có              | Không         | Không                         |
| Tạo đơn thay khách                  | Chưa triển khai | Chưa triển khai | Không         | Không                         |
| Nhận/từ chối/chế biến món           | Có              | Không           | Có            | Không                         |
| Đánh `SERVED`                       | Có              | Có              | Không         | Không                         |
| Huỷ món sau `PENDING`               | Có              | Có              | Không         | Không                         |
| Nhận/đóng yêu cầu                   | Có              | Có              | Không         | Không                         |
| Xác nhận thanh toán thủ công        | Có              | Có              | Không         | Không                         |
| Xử lý ngoại lệ SePay / xem đối soát | Có              | Không           | Không         | Không                         |
| Mở ca thu ngân                      | Có              | Có              | Không         | Không                         |
| Chốt ca thu ngân                    | Có              | Ca mình mở      | Không         | Không                         |
| Quản lý tài khoản nhân viên         | Có              | Không           | Không         | Không                         |
| Cấu hình tài khoản nhận tiền        | Có              | Không           | Không         | Không                         |
| Xem hạn mức                         | Có              | Không           | Không         | Không                         |
| Xem báo cáo doanh thu               | Có              | Không           | Không         | Không                         |
| Thao tác trong tab/phiên            | Có              | Có              | Theo hàng đợi | Tab mình                      |

Ghi chú: "Có" nghĩa là trong phạm vi quán của membership; mọi kiểm tra quyền phải chạy sau khi xác định tenant từ membership, không tin `restaurant_id` do client gửi.

## 6. Tiền, thời gian và báo cáo

- Tiền là `integer` VND; không dùng floating point.
- `amount_due_vnd` và `amount_received_vnd` là snapshot tại thời điểm đóng tab.
- Doanh thu ghi nhận tại `payments.confirmed_at`, theo `amount_received_vnd`; ngày tính theo `Asia/Ho_Chi_Minh`.
- Bill tab gồm mọi món của tab chưa `CANCELLED`/`REJECTED`; món chưa `SERVED` được liệt kê khi đóng tab để nhân viên chọn huỷ hoặc vẫn tính (BR-065, BR-066).
- Hao hụt suy ra từ lịch sử: `REJECTED` từ `ACCEPTED`/`PREPARING`; `CANCELLED` từ `ACCEPTED`/`PREPARING`/`READY` (BR-103).
- Tab khách bỏ về ghi `ABANDONED_UNPAID`; báo cáo tách khoản này theo tab (BR-071, `OQ-14`).

## 7. Audit

- Phạm vi: cấu hình quán, tài khoản nhận tiền, membership, bàn, danh mục, món, tuỳ chọn (BR-082).
- Mỗi bản ghi cần ai, lúc nào, giá trị trước và sau; đã có `old_values`/`new_values` JSONB và ghi cho món/tuỳ chọn/bàn ở M4, membership/tài khoản nhân viên ở PR #32 (xem `schema-service-payment-audit.md`).
- Audit là append-only; không update/delete.
- Thay đổi trạng thái món có lịch sử riêng ở `order_item_status_history`; không thay thế audit cấu hình.

## 8. Khoảng trống đã xử lý trong schema Prisma (cập nhật 2026-12-27)

- Đã thêm `order_item_status_history.note`/`actor_membership_id`; CHECK lý do đã nằm trong migration init SQL.
- Đã thêm `payments.reconciliation_note`/`confirmed_by_membership_id`; CHECK `reconciliation`/lý do đã có trong migration. Migration SePay bổ sung `confirmation_source`/`sepay_transaction_id`, cho phép `confirmed_by_membership_id` null với nguồn `SEPAY`.
- Đã thêm `audit_logs.old_values`/`new_values` JSONB nullable; audit before/after cho món/tuỳ chọn/bàn đã làm ở M4, membership/tài khoản nhân viên ở PR #32, audit mở rộng phiên/đơn/thanh toán vẫn là mục `S` sau MVP.
- Đã thêm `sessions.opened_at`/`opened_by_membership_id`/`closed_by_membership_id`/`close_note`/`updated_at`; migration SePay bổ sung `close_source`.
- Đã thêm `order_items.created_at`/`updated_at`; partial index hàng đợi đã nằm trong migration SQL.
- Đã thêm unique `order_batches(session_id, idempotency_key)`, unique `payment_qrs(tab_id, version)`, `payment_qrs.transfer_code`, partial unique QR còn hiệu lực theo tab và partial unique tên bàn active; migration bổ sung `sepay_transactions`, `cashier_shifts`, `users.avatar_url`, composite FK và partial unique ca `OPEN`; migration `20261227000000_add_bill_tabs` bổ sung `bill_tabs`, `order_item_tab_moves`, `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, `payments.tab_id` unique, `bill_tabs.payment_reference` unique, unique `(tab_id, version)` và partial unique QR hoạt động theo tab.
- Đã chạy migration init, `20261220000000_add_payment_qr_transfer_reported_at`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar`, `20261227000000_add_bill_tabs`, seed, reset demo và các bộ e2e liên quan. Còn lại: audit mở rộng phiên/đơn/thanh toán, kiểm thử âm từng CHECK vật lý đầy đủ, TTL QR và các mục `P`/`S` chưa làm.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Đơn và món](./schema-orders.md)
- [Dịch vụ, thanh toán và audit](./schema-service-payment-audit.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
