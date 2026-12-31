---
title: Quy tắc nghiệp vụ gắn với schema
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Quy tắc nghiệp vụ gắn với schema

> TL;DR: Bảng nối mã `D-*`/`BR-*` với bảng, cột và tầng thực thi: quy tắc nào enforce ở DB (chi tiết vật lý ở [schema-constraints.md](./schema-constraints.md)), quy tắc nào ở service, và quy tắc nào là invariant cần kiểm thử; kèm quy tắc tiền/báo cáo và audit. State machine và ma trận quyền theo vai trò nằm ở [schema-states-and-permissions.md](./schema-states-and-permissions.md). `last_verified` 2027-01-01 chỉ đối chiếu schema/migration/BR/D trong repo; trạng thái vận hành và e2e giữ snapshot 2026-12-27, chưa kiểm chứng lại.

## 1. Cách đọc

- **DB**: unique, partial unique, FK hoặc CHECK; danh sách constraint vật lý ở [schema-constraints.md](./schema-constraints.md).
- **Service**: cần transaction, kiểm tra quyền, kiểm tra tenant hoặc state machine.
- **Test**: invariant không enforce được ở DB, cần integration test.
- Mã `BR-*` đầy đủ nằm trong [rules-business-rules.md](../../domain/rules-business-rules.md); tài liệu này chỉ lọc phần liên quan schema.

## 2. Invariant cấp schema

| Invariant                             | Bảng/cột                                                                                         | Tầng enforce                | Proof                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------- | -------------------------------------------------- |
| Một phiên mở mỗi bàn                  | `sessions(table_id) WHERE status = 'OPEN'`                                                       | DB partial unique + service | Mở phiên thứ hai bị từ chối                        |
| Một khoản thanh toán mỗi tab          | `payments.tab_id` unique                                                                         | DB + service                | Xác nhận lần hai trên tab bị từ chối               |
| Một tab mở tối thiểu mỗi phiên mở     | `sessions.status`, `bill_tabs.status`                                                            | Service transaction         | Mở phiên tạo tab đầu; đóng tab cuối mới đóng phiên |
| Một yêu cầu mở theo phiên/tab         | `service_requests` partial unique `(session_id)` cho `CALL_STAFF`, `(tab_id)` cho `REQUEST_BILL` | DB partial unique + service | Bấm lại không tạo bản ghi mới                      |
| Idempotency gửi món                   | `order_batches(session_id, idempotency_key)`                                                     | DB unique + service         | Retry không tạo batch mới                          |
| Không xoá cứng món/bàn                | `menu_items.status`, `dining_tables.status`                                                      | API + DB                    | Không có endpoint xoá                              |
| Snapshot món                          | `order_items.name_snapshot`, `unit_price_vnd`, `order_item_options.option_name_snapshot`         | Service                     | Bill không đổi khi giá món đổi                     |
| Cô lập tenant                         | `restaurant_id` trên bảng nghiệp vụ                                                              | Service + integration test  | A không đọc/ghi dữ liệu B                          |
| Quota đang hoạt động                  | `restaurant_limits`, trạng thái bảng/món/membership                                              | Service transaction         | Tạo vượt trần bị chặn                              |
| QR còn hiệu lực                       | `payment_qrs.invalidated_at` theo `tab_id`                                                       | Service + partial unique    | Bill tab đổi thì QR tab đó không dùng được         |
| Mã QR duy nhất theo phiên bản         | `payment_qrs.transfer_code` unique, `bill_fingerprint` và CHECK cặp                              | DB + service                | Không ghép nhầm QR cũ cùng số tiền                 |
| Một khoản thu cho một giao dịch SePay | `payments.sepay_transaction_id` unique + CHECK nguồn                                             | DB + service                | Gửi lại webhook không ghi thu lần hai              |
| Chống trùng giao dịch ngân hàng       | `sepay_transactions.provider_transaction_id` unique                                              | DB + service                | Cùng `id` SePay không tạo giao dịch mới            |
| Một ca thu ngân mở mỗi quán           | `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`                                            | DB partial unique + service | Mở ca thứ hai bị từ chối                           |
| Tài khoản/trạng thái ca khớp          | `cashier_shifts_totals_match`, `cashier_shifts_state_check`                                      | DB CHECK + service          | Chốt ca thiếu số/lý do bị từ chối                  |

## 3. Ánh xạ rule → schema

### 3.1. Phiên

| Rule           | Bảng/cột                                                                           | Ghi chú                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| BR-001         | `sessions.table_id`, `status`                                                      | Partial unique `OPEN`; mỗi phiên có thể có nhiều tab                                                                   |
| BR-002, BR-003 | `sessions.status`, `bill_tabs`, `dining_tables.qr_token`                           | Bàn trống mở phiên + tab đầu; bàn đang mở thì chọn/tạo tab                                                             |
| BR-004, BR-005 | `sessions.status`, `bill_tabs.status`, `closed_at`, `close_reason`, `close_source` | Tab đóng thủ công/tự động; phiên đóng khi tab cuối đóng; metadata phiên theo tab cuối; không auto-close theo thời gian |
| BR-006         | `sessions.status`                                                                  | Bàn trống suy ra từ không có phiên `OPEN`; `dining_tables.status` chỉ là `ACTIVE`/`INACTIVE`                           |
| BR-007         | `restaurant_settings.session_warning_minutes`                                      | Cảnh báo khi vượt ngưỡng                                                                                               |
| BR-008         | `sessions.guest_display_name`, `bill_tabs.label`                                   | Tên phiên mặc định theo bàn; nhãn tab mặc định `Nhóm N`, người tạo/nhân viên sửa                                       |
| BR-009         | `session_table_moves`                                                              | Giữ nguyên phiên, mọi tab, món và lịch sử                                                                              |
| BR-010         | —                                                                                  | Gộp bàn ngoài phạm vi                                                                                                  |

### 3.2. Đơn và món

| Rule   | Bảng/cột                                                                                         | Ghi chú                                                     |
| ------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| BR-020 | `order_batches`                                                                                  | Mỗi lần gửi một batch; không trạng thái batch               |
| BR-021 | `order_items.name_snapshot`, `unit_price_vnd`, `note`, `order_item_options.option_name_snapshot` | Snapshot tại thời điểm gửi                                  |
| BR-022 | `order_items.status`                                                                             | Mặc định `PENDING`                                          |
| BR-023 | `order_items.status`, `order_item_status_history`                                                | Khách chỉ huỷ `PENDING`; sau đó Owner/Employee huỷ có lý do |
| BR-024 | `order_item_status_history.note`                                                                 | Kitchen từ chối `PENDING`/`ACCEPTED` có lý do               |
| BR-025 | `order_item_status_history`                                                                      | from, to, actor, time, note                                 |
| BR-026 | `order_items.status`                                                                             | Transaction/optimistic lock                                 |
| BR-027 | `order_items.status`                                                                             | `READY`/`SERVED`                                            |
| BR-028 | `memberships.role`                                                                               | Owner làm được mọi bước                                     |
| BR-029 | `order_items.tab_id`                                                                             | Không có `PAID` trên món; thanh toán thuộc tab              |
| BR-030 | `menu_items.status`, `dining_tables.status`                                                      | Không xoá cứng; chỉ Owner ngưng/ẩn                          |
| BR-031 | `order_items.option_set_key`, `note`                                                             | Gộp hiển thị theo món + tuỳ chọn + ghi chú                  |
| BR-101 | `order_batches.created_by_membership_id`                                                         | Employee tạo hộ; NULL = khách; chưa triển khai              |
| BR-102 | `menu_items.status`                                                                              | `ACTIVE`, `SOLD_OUT`, `HIDDEN`; quota                       |

### 3.3. Bếp

| Rule   | Bảng/cột                                                             | Ghi chú                                                                                                      |
| ------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| BR-040 | `order_items.due_at`, `prep_minutes`, `order_batches.created_at`     | `dueAt = submittedAt + prep + buffer`                                                                        |
| BR-041 | `order_items.due_at`, `order_batches.created_at`                     | Sắp theo `due_at`, tie-break theo thời điểm gửi batch                                                        |
| BR-042 | `restaurant_settings.crowded_item_threshold`, `crowded_wait_minutes` | Ngưỡng đông; UI hiện dùng hằng số 20/15                                                                      |
| BR-043 | `order_items.due_at`                                                 | Nhãn sắp trễ/trễ                                                                                             |
| BR-044 | `order_items.is_rushed`, `due_at`                                    | Cờ gấp giảm 5 phút; schema có cột, chưa có luồng đặt                                                         |
| BR-045 | `order_items.due_at`, `status`                                       | Quy tắc: khoảng 5 phút quanh ước lượng, không countdown (Authoritative); code chưa triển khai ETA (Observed) |
| BR-046 | `restaurant_settings.kitchen_capacity`                               | Capacity mặc định 2                                                                                          |
| BR-047 | `order_items.status`                                                 | Kitchen chỉ thấy hàng đợi và món vừa xong trong ca                                                           |

### 3.4. Yêu cầu, thanh toán, quyền

| Rule           | Bảng/cột                                                                             | Ghi chú                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| BR-055..BR-059 | `service_requests`                                                                   | `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab, partial unique tương ứng                                             |
| BR-065         | `order_items.status`, `order_items.tab_id`                                           | Bill tab gồm món chưa `CANCELLED`/`REJECTED` của tab                                                                   |
| BR-066         | `order_item_status_history`                                                          | Giao món/chuyển trạng thái ghi lịch sử; huỷ có lý do                                                                   |
| BR-067, BR-068 | `payments.tab_id`                                                                    | Một khoản/tab; Owner/Employee xác nhận                                                                                 |
| BR-069         | `payments.amount_received_vnd`, `reconciliation`, `reconciliation_note`              | Thiếu/thừa; lý do bắt buộc                                                                                             |
| BR-070         | `bill_tabs.status`, `sessions.status`, `payments.confirmed_at`                       | Thanh toán đóng tab; phiên đóng khi tab cuối đóng; huỷ `REQUEST_BILL` còn mở                                           |
| BR-071         | `bill_tabs.close_reason`, `payments`                                                 | Khách bỏ về theo tab; báo cáo tách theo tab                                                                            |
| BR-072         | `payment_qrs`, `restaurant_payment_accounts`                                         | QR theo số tiền và `transfer_code` (`SQ`) của phiên bản QR; QR legacy fallback `payment_reference` (`SL`) của tab      |
| BR-073         | `payments.confirmed_at`, `amount_received_vnd`                                       | Doanh thu tại xác nhận, cộng theo từng Payment                                                                         |
| BR-080..BR-086 | `memberships`, `restaurant_limits`                                                   | Quyền và hạn mức                                                                                                       |
| BR-103         | `order_item_status_history`                                                          | Hao hụt suy ra từ lịch sử                                                                                              |
| BR-104..BR-112 | `sepay_transactions`, `payment_qrs`, `payments`, `bill_tabs`, `sessions`             | Xác thực webhook, chống trùng, chờ giao/khóa gọi thêm theo tab, tự hoàn tất, quyền Owner; CHECK nguồn `MANUAL`/`SEPAY` |
| BR-113         | `payments`, `payment_qrs`, `sepay_transactions`                                      | Sổ đối soát chỉ đọc cho Owner                                                                                          |
| BR-114..BR-117 | `cashier_shifts`, `payments.confirmed_at`                                            | Ca chung, snapshot doanh thu, cảnh báo SePay chờ, quá hạn và breakdown ngày                                            |
| BR-118..BR-127 | `bill_tabs`, `order_items.tab_id`, `order_item_tab_moves`, `service_requests.tab_id` | Nhiều tab trên một phiên, quyền khách theo tab, chuyển món/cả đợt, đóng tab/phiên, báo cáo theo Payment/tab            |

## 4. Tiền, thời gian và báo cáo

- Tiền là `integer` VND; không dùng floating point.
- `amount_due_vnd` và `amount_received_vnd` là snapshot tại thời điểm đóng tab.
- Doanh thu ghi nhận tại `payments.confirmed_at` theo `amount_received_vnd` của từng Payment (mỗi tab tối đa một Payment); ngày tính theo `Asia/Ho_Chi_Minh`; ca thu ngân cũng tổng hợp theo `confirmed_at` (`BR-073`, `BR-114`).
- Bill tab gồm mọi món của tab chưa `CANCELLED`/`REJECTED`; món chưa `SERVED` được liệt kê khi đóng tab để nhân viên chọn huỷ hoặc vẫn tính (`BR-065`, `BR-066`).
- Hao hụt suy ra từ lịch sử: `REJECTED` từ `ACCEPTED`; `CANCELLED` từ `ACCEPTED`/`PREPARING`/`READY` (`BR-103`).
- Tab khách bỏ về ghi `ABANDONED_UNPAID`, không tạo Payment; báo cáo tách khoản này theo tab (`BR-071`, `OQ-14`).

## 5. Audit

- Phạm vi enum và luồng ghi: cấu hình quán, tài khoản nhận tiền, membership, bàn, danh mục, món, tuỳ chọn (`BR-082`); code hiện chỉ ghi `MENU_ITEM`, `MENU_OPTION`, `DINING_TABLE`, `MEMBERSHIP` (Observed).
- Mỗi bản ghi cần ai, lúc nào, giá trị trước và sau; đã có `old_values`/`new_values` JSONB và ghi cho món/tuỳ chọn/bàn và tài khoản nhân viên (`MEMBERSHIP`), xem [schema-service-payment-audit.md](./schema-service-payment-audit.md).
- Audit là append-only; không update/delete.
- Thay đổi trạng thái món có lịch sử riêng ở `order_item_status_history`; không thay thế audit cấu hình.

## 6. Khoảng trống và snapshot

- Audit chưa phủ phiên/đơn/thanh toán; code mới ghi 4 loại `MENU_ITEM`, `MENU_OPTION`, `DINING_TABLE`, `MEMBERSHIP`.
- QR chưa có TTL tự động theo thời gian; "Hết hiệu lực" chỉ dựa trên `invalidated_at`.
- Chưa triển khai tạo đơn hộ (`BR-101`), luồng đặt cờ gấp (`BR-044`) và ETA (`BR-045`, `BR-046`).
- Kiểm thử âm từng CHECK vật lý còn thiếu theo ghi nhận.
- Snapshot vận hành 2026-12-27 (chưa kiểm chứng lại ngày 2027-01-01): 6 migration đã được ghi nhận áp dụng (Neon `seatly_db` và dev/staging/production theo tài liệu triển khai); seed, lệnh reset dữ liệu mẫu (`db:reset-sample`) và các bộ e2e liên quan đã chạy theo ghi nhận 2026-12-27. Script `db:reset-sample` có trong `apps/api/package.json` (`tsx prisma/seed.ts --reset`) và reset 3 tenant seed A/B/C.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [State machine và ma trận quyền](./schema-states-and-permissions.md)
- [Đơn và món](./schema-orders.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
