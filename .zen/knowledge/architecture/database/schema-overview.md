---
title: Tổng quan schema cơ sở dữ liệu Seatly
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Tổng quan schema cơ sở dữ liệu Seatly

> TL;DR: Schema hiện có 25 bảng PostgreSQL và 18 enum, materialize tại `apps/api/prisma/schema.prisma` qua 6 migration. Mỗi phiên phục vụ bàn chứa nhiều tab thanh toán (`bill_tabs`); mỗi món, QR, khoản thu và `REQUEST_BILL` gắn theo tab. Khóa, unique và index ở `schema-keys-indexes.md`; CHECK và FK chi tiết ở `schema-constraints.md`; quan hệ ở `schema-relationships.md`.

Đã đối chiếu `schema.prisma`, 6 migration, seed và `D-*`/`BR-*` ngày 2027-01-01. Các trạng thái vận hành bên dưới (migration đã apply trên Neon/staging/production, kết quả e2e, benchmark) giữ snapshot ngày 2026-12-27, chưa chạy lại.

## 1. Phạm vi và trạng thái

Tài liệu mô tả cấu trúc schema hiện tại và các bổ sung đã chốt. Nguồn cấu trúc là `apps/api/prisma/schema.prisma` và 6 migration SQL. Các mốc chính:

- Có `apps/api/prisma/schema.prisma`, `apps/api/prisma.config.ts` và Prisma `7.10.1` trong `apps/api`; Client generate vào `apps/api/src/generated/prisma` (ignored, không commit).
- 6 migration: `20261216000000_init` (21 bảng nền, 14 enum), `20261220000000_add_payment_qr_transfer_reported_at`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar` và `20261227000000_add_bill_tabs`.
- Migration `20261227000000_add_bill_tabs` thêm `bill_tabs`, `order_item_tab_moves`, `tab_id` trên `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định và bỏ `sessions.payment_reference`. Các composite FK (SePay và tab/cùng phiên) nằm trong migration SQL; Prisma schema chỉ khai báo quan hệ đơn cột và các `@@unique` làm đích.
- Seed tạo 3 quán (A/C 30 bàn, B demo 10 bàn), 30 món có ảnh, 27 tuỳ chọn, 4 phiên (4 tab thanh toán), 7 order item và 3 payment; `pnpm --filter @seatly/api db:reset-sample` reset 3 tenant seed A/B/C rồi seed lại.
- Snapshot vận hành ngày 2026-12-27: `prisma validate`/`generate` pass; `prisma migrate status` up to date; migration bill tabs đã apply trên Neon `seatly_db` (tài liệu triển khai ghi nhận migration SePay/cashier shifts/avatar đã apply trên dev/staging/production); e2e API có 10 suite, 72 case đã đạt qua các lần chạy (xem [hồ sơ multi-tab](../../../tasks/done/multi-tab-billing/multi-tab-billing.md)); mốc 26/12/2026 là 10/10 suite, 69/69 test ([hồ sơ hardening](../../../tasks/done/m5-hardening/m5-hardening.md)).
- SePay đã có trong mã nguồn, mặc định tắt; đã kiểm thử webhook ký mô phỏng và giao dịch thật ở local/staging, production xác nhận webhook và xử lý ngoại lệ `REVIEW` (snapshot 2026-12-27). Chức năng đối soát, chốt ca thu ngân, quản lý tài khoản nhân viên, chuyển bàn, điều phối bếp nâng cao và ảnh đại diện đã có trong mã nguồn. Các mục còn là ý định (`P`/`S`/`F`) không phải hành vi quan sát được.
- `knowledge/architecture/diagrams/erd-full.dbml` (25 bảng, 18 enum, 69 FK) và `erd-core.dbml` (16 bảng chính) đồng bộ ngày 2026-12-27; CHECK, partial unique và index nằm trong migration SQL.

### 1.1. Schema là baseline sống

Cấu trúc 25 bảng hiện tại là baseline sống cho phạm vi hiện tại, không phải hợp đồng bất biến. Khi yêu cầu nghiệp vụ, quy mô dữ liệu, ràng buộc kỹ thuật hoặc cách vận hành thay đổi, xem xét điều chỉnh schema như việc bình thường.

Mỗi thay đổi cần ghi quyết định (`D-*`), cập nhật `BR-*` nếu có, viết migration, chạy kiểm thử và cập nhật tài liệu. Khi tài liệu lệch với schema đã materialize, Prisma schema và migration đã áp dụng là nguồn cấu trúc hiện tại.

## 2. Cách đọc bộ tài liệu

13 tài liệu chi tiết dưới đây phủ các nhóm bảng và ràng buộc; phần tổng quan chung và quy ước đọc đã nằm trong file này.

| Tài liệu                                                               | Trả lời câu hỏi                                                  |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [schema-identity-tenancy.md](./schema-identity-tenancy.md)             | Tài khoản, token đăng nhập, quán và membership                   |
| [schema-restaurant-config.md](./schema-restaurant-config.md)           | Cấu hình quán, hạn mức và tài khoản nhận tiền                    |
| [schema-menu.md](./schema-menu.md)                                     | Bàn, danh mục, món và tuỳ chọn món                               |
| [schema-sessions.md](./schema-sessions.md)                             | Phiên phục vụ, tab thanh toán và lịch sử chuyển bàn              |
| [schema-orders.md](./schema-orders.md)                                 | Batch gửi món, dòng món, tuỳ chọn snapshot và lịch sử trạng thái |
| [schema-service-payment-audit.md](./schema-service-payment-audit.md)   | Yêu cầu từ khách, thanh toán, QR và audit                        |
| [schema-sepay-and-shifts.md](./schema-sepay-and-shifts.md)             | Đối soát SePay và ca thu ngân                                    |
| [schema-states-and-permissions.md](./schema-states-and-permissions.md) | State machine và ma trận quyền theo vai trò                      |
| [schema-relationships.md](./schema-relationships.md)                   | Toàn bộ quan hệ, cardinality và cách cô lập tenant               |
| [schema-keys-indexes.md](./schema-keys-indexes.md)                     | Khóa, unique, partial index và index hiệu năng                   |
| [schema-constraints.md](./schema-constraints.md)                       | Check constraint, unique và hành vi FK                           |
| [schema-business-rules.md](./schema-business-rules.md)                 | Invariant và ánh xạ `BR-*`/`D-*` vào bảng, cột và tầng thực thi  |
| [schema-open-questions.md](./schema-open-questions.md)                 | Điểm còn mở, khoảng trống của DBML và checklist materialize      |

Khi cần tra một bảng, đọc file nhóm trước, rồi mở file quan hệ hoặc index nếu cần chi tiết liên bảng.

## 3. Nguồn và mức độ chắc chắn

| Nguồn                           | Vai trò                                         | Ghi chú                                                                       |
| ------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `decisions-business-log.md`     | Quyết định đã chấp nhận `D-001`–`D-047`         | Không sửa lịch sử quyết định                                                  |
| `rules-business-rules.md`       | Quy tắc `BR-001`–`BR-127`                       | Authoritative cho ý định thiết kế                                             |
| `data-constraints.md`           | Quy mô, PII, kiểu dữ liệu, quy ước              | Authoritative cho ràng buộc dữ liệu                                           |
| `apps/api/prisma/schema.prisma` | Cấu trúc Prisma đã materialize và validate      | Nguồn cấu trúc hiện tại                                                       |
| `erd-full.dbml`                 | ERD tổng hợp 25 bảng, 18 enum, 69 FK            | Đồng bộ DBML/PNG ngày 27/12/2026; CHECK/partial index nằm trong migration SQL |
| Brief rev2 của `data-architect` | Default, check, index và các phương án 1A/2A/3A | Input thiết kế ngày 2026-12-02, không nằm trong repo                          |

Brief rev2 là input thiết kế, không phải file trong repo. Điểm chưa có trong nguồn đã chốt được đánh dấu **Đề xuất** hoặc **Mở**.

Cách ghi trong bộ tài liệu:

- **Authoritative**: có trong `D-*`, `BR-*`, `data-constraints` hoặc brief rev2 đã chốt.
- **Observed/Derived**: cấu trúc đang có trong `schema.prisma`/migration và hệ quả trực tiếp từ đó.
- **Đề xuất**: chi tiết kỹ thuật hợp lý nhưng chưa chốt; phần đã áp dụng khi materialize nằm ở mục 8, phần còn lại theo dõi ở `schema-open-questions.md`.
- **Mở / Decision required / Unknown**: chưa có quyết định, nằm trong `schema-open-questions.md`.

## 4. Quy ước chung

- Khóa chính dùng `uuid`; khóa ngoại cùng kiểu với khóa chính được tham chiếu. Composite FK chỉ có trong migration SQL.
- 21 bảng nghiệp vụ mang `restaurant_id`; `restaurants` là gốc tenant, `users` và `refresh_tokens` là bảng toàn cục, `order_item_options` suy ra tenant qua `order_items`.
- Tiền dùng `integer` VND; tên cột kết thúc bằng `_vnd`.
- Thời gian dùng `timestamptz(3)`; báo cáo tính theo `Asia/Ho_Chi_Minh`.
- Không xoá cứng món hoặc bàn; dùng trạng thái `INACTIVE`/`HIDDEN`.
- Dữ liệu lịch sử của đơn lưu snapshot: tên món, đơn giá, tên tuỳ chọn, ghi chú.
- Quan hệ trong DBML: `>` là many-to-one, `-` là one-to-one, `>?` là many-to-one cho phép null.
- Mọi thay đổi trạng thái nghiệp vụ phải có thời điểm; các bảng trạng thái cần đủ timestamp để dựng lại lịch sử.

### 4.1. Thuật ngữ

| Thuật ngữ      | Nghĩa trong tài liệu                                           |
| -------------- | -------------------------------------------------------------- |
| Tenant         | Quán; `restaurant_id` là khóa tenant                           |
| Membership     | Liên kết user–quán–vai trò; nguồn quyền                        |
| Batch          | Một lần gửi món theo phiên; không có trạng thái riêng          |
| Tab thanh toán | `bill_tabs` thuộc một phiên, đơn vị hóa đơn/QR/khoản thu       |
| Snapshot       | Giá trị được chép tại thời điểm gửi, không đọc lại nguồn       |
| Partial unique | Unique chỉ áp dụng trên các dòng thoả điều kiện                |
| EDD / ETA      | Hạn chót nội bộ của bếp / khoảng thời gian khách thấy          |
| Hao hụt        | Món bị từ chối hoặc huỷ sau khi đã nhận/làm; suy ra từ lịch sử |

Bảng đầy đủ cho thuật ngữ nghiệp vụ và kỹ thuật: [glossary-seatly.md](../../glossary/glossary-seatly.md) và [glossary-engineering.md](../../glossary/glossary-engineering.md).

## 5. Bản đồ 25 bảng

| Nhóm                  | Bảng                          | Vai trò                                                                                                                         |
| --------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Danh tính và tenant   | `users`                       | Tài khoản đăng nhập toàn cục, gồm `avatar_url`                                                                                  |
| Danh tính và tenant   | `refresh_tokens`              | Refresh token đã hash, TTL và thu hồi                                                                                           |
| Danh tính và tenant   | `restaurants`                 | Quán, trạng thái hoạt động                                                                                                      |
| Danh tính và tenant   | `restaurant_settings`         | Capacity bếp, buffer, ngưỡng đông, cảnh báo phiên                                                                               |
| Danh tính và tenant   | `restaurant_limits`           | Hạn mức bàn, món, nhân viên                                                                                                     |
| Danh tính và tenant   | `restaurant_payment_accounts` | Tài khoản nhận tiền VietQR/SePay                                                                                                |
| Danh tính và tenant   | `memberships`                 | Vai trò của một user trong một quán                                                                                             |
| Thực đơn và bàn       | `dining_tables`               | Bàn và token QR tĩnh                                                                                                            |
| Thực đơn và bàn       | `menu_categories`             | Danh mục món                                                                                                                    |
| Thực đơn và bàn       | `menu_items`                  | Món, giá, thời gian chuẩn bị, trạng thái bán                                                                                    |
| Thực đơn và bàn       | `menu_options`                | Tuỳ chọn phẳng gắn trực tiếp vào món                                                                                            |
| Phiên và đơn          | `sessions`                    | Phiên phục vụ của bàn; đơn vị vận hành/bếp; metadata đóng tổng hợp                                                              |
| Phiên và đơn          | `bill_tabs`                   | Tab thanh toán (nhóm khách) thuộc phiên, đơn vị hóa đơn/QR/khoản thu                                                            |
| Phiên và đơn          | `session_table_moves`         | Lịch sử chuyển bàn trong phiên                                                                                                  |
| Phiên và đơn          | `order_batches`               | Nhóm món của một lần gửi theo phiên, có idempotency key                                                                         |
| Phiên và đơn          | `order_items`                 | Dòng món thuộc một tab, snapshot và hạn chót bếp                                                                                |
| Phiên và đơn          | `order_item_options`          | Snapshot tuỳ chọn của dòng món                                                                                                  |
| Phiên và đơn          | `order_item_status_history`   | Lịch sử chuyển trạng thái món                                                                                                   |
| Phiên và đơn          | `order_item_tab_moves`        | Lịch sử chuyển món giữa các tab trong phiên                                                                                     |
| Dịch vụ và thanh toán | `service_requests`            | `CALL_STAFF` theo phiên hoặc `REQUEST_BILL` theo tab                                                                            |
| Dịch vụ và thanh toán | `payments`                    | Khoản thanh toán duy nhất của tab, gồm nguồn xác nhận                                                                           |
| Dịch vụ và thanh toán | `payment_qrs`                 | QR VietQR theo tab, có version, mã `SQ`, fingerprint và thời điểm vô hiệu                                                       |
| Dịch vụ và thanh toán | `sepay_transactions`          | Giao dịch ngân hàng đã xác thực, chờ giao/đối soát/áp dụng/loại bỏ                                                              |
| Dịch vụ và thanh toán | `cashier_shifts`              | Ca thu ngân chung của quán và snapshot doanh thu/tiền mặt khi chốt                                                              |
| Dịch vụ và thanh toán | `audit_logs`                  | Nhật ký thay đổi; enum `AuditEntityType` gồm 7 loại, code hiện chỉ ghi `MENU_ITEM`, `MENU_OPTION`, `DINING_TABLE`, `MEMBERSHIP` |

## 6. Enum

| Enum                        | Giá trị                                                                                                                        | Dùng ở                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `RestaurantStatus`          | `ACTIVE`, `SUSPENDED`                                                                                                          | `restaurants.status`                              |
| `StaffRole`                 | `OWNER`, `EMPLOYEE`, `KITCHEN`                                                                                                 | `memberships.role`, `audit_logs.actor_role`       |
| `MembershipStatus`          | `ACTIVE`, `INACTIVE`                                                                                                           | `memberships.status`                              |
| `DiningTableStatus`         | `ACTIVE`, `INACTIVE`                                                                                                           | `dining_tables.status`                            |
| `MenuItemStatus`            | `ACTIVE`, `SOLD_OUT`, `HIDDEN`                                                                                                 | `menu_items.status`                               |
| `SessionStatus`             | `OPEN`, `CLOSED`                                                                                                               | `sessions.status`, `bill_tabs.status`             |
| `SessionCloseReason`        | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED`                                                                              | `sessions.close_reason`, `bill_tabs.close_reason` |
| `OrderItemStatus`           | `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `REJECTED`, `CANCELLED`                                                 | `order_items.status`, lịch sử                     |
| `ServiceRequestType`        | `CALL_STAFF`, `REQUEST_BILL`                                                                                                   | `service_requests.type`                           |
| `ServiceRequestStatus`      | `PENDING`, `ACKNOWLEDGED`, `DONE`, `CANCELLED`                                                                                 | `service_requests.status`                         |
| `PaymentMethod`             | `CASH`, `VIETQR`                                                                                                               | `payments.method`                                 |
| `ReconciliationStatus`      | `EXACT`, `UNDERPAID`, `OVERPAID`                                                                                               | `payments.reconciliation`                         |
| `PaymentConfirmationSource` | `MANUAL`, `SEPAY`                                                                                                              | `payments.confirmation_source`                    |
| `SessionCloseSource`        | `MANUAL`, `SEPAY`                                                                                                              | `sessions.close_source`, `bill_tabs.close_source` |
| `SepayTransactionStatus`    | `WAITING_SERVICE`, `REVIEW`, `APPLIED`, `DISMISSED`                                                                            | `sepay_transactions.status`                       |
| `CashierShiftStatus`        | `OPEN`, `CLOSED`                                                                                                               | `cashier_shifts.status`                           |
| `AuditEntityType`           | `RESTAURANT_SETTINGS`, `RESTAURANT_PAYMENT_ACCOUNT`, `MEMBERSHIP`, `DINING_TABLE`, `MENU_CATEGORY`, `MENU_ITEM`, `MENU_OPTION` | `audit_logs.entity_type`                          |
| `AuditAction`               | `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR`                                                                               | `audit_logs.action`                               |

`SessionStatus`, `SessionCloseReason`, `PaymentConfirmationSource`, `SepayTransactionStatus`, `CashierShiftStatus` và `OrderItemStatus` là các enum quan trọng nhất; state machine chi tiết nằm trong [schema-states-and-permissions.md](./schema-states-and-permissions.md).

## 7. Invariant cấp schema

1. Mỗi bàn có tối đa một phiên `OPEN`; enforce bằng partial unique `sessions_one_open_per_table` trên `sessions(table_id) WHERE status = 'OPEN'`.
2. Mỗi phiên có ít nhất một tab `OPEN` (service kiểm tra); số thứ tự tab unique trong phiên bằng `(session_id, number)` trên `bill_tabs`.
3. Mỗi tab có tối đa một khoản thanh toán; enforce bằng unique `payments(tab_id)`. Một phiên có thể có nhiều khoản thu cho các tab khác nhau.
4. `CALL_STAFF` tối đa một yêu cầu mở mỗi phiên; `REQUEST_BILL` tối đa một yêu cầu mở mỗi tab; enforce bằng hai partial unique trên `service_requests`.
5. Mỗi lần gửi món có một idempotency key unique theo phiên để chặn gửi trùng.
6. Mỗi dòng món thuộc đúng một tab qua `order_items.tab_id` và composite FK `(session_id, tab_id)`; giữ snapshot tên, giá, tuỳ chọn, ghi chú; không đọc lại giá hiện tại.
7. Không xoá cứng món hoặc bàn; chỉ đổi trạng thái.
8. Cô lập tenant bằng service scoping và integration test (`D-025`); đã có composite FK cho SePay, payments và các quan hệ tab/cùng phiên; các quan hệ khác vẫn là single-column FK.
9. Mọi thay đổi cấu hình, tài khoản nhận tiền, tài khoản nhân viên, món, bàn, tuỳ chọn thuộc phạm vi audit phải ghi `audit_logs`.
10. Mỗi tab có tối đa một QR còn hiệu lực; enforce bằng partial unique `payment_qrs(tab_id) WHERE invalidated_at IS NULL`; mỗi phiên bản QR có `transfer_code` `SQ` unique.
11. Mỗi giao dịch ngân hàng (`provider_transaction_id`) chỉ lưu một lần; mỗi giao dịch chỉ sinh tối đa một khoản thanh toán (`payments.sepay_transaction_id` unique); nguồn `SEPAY` bắt buộc `VIETQR`/`EXACT`/không có người xác nhận.
12. Mỗi quán có tối đa một ca thu ngân `OPEN`; enforce bằng partial unique `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`.

## 8. Trạng thái materialize

Các mốc dưới đây là lịch sử triển khai; cấu trúc hiện tại kiểm chứng từ `schema.prisma` và 6 migration.

- 2026-12-16 — materialize 21 bảng nền, 14 enum; bổ sung `users.password_hash`, timestamps `timestamptz(3)`, cột đóng phiên, `dining_tables.capacity`, `order_items.created_at`, `order_item_status_history.note`/`actor_membership_id`, `payments.reconciliation_note`/`confirmed_by_membership_id`, `audit_logs.old_values`/`new_values`, `menu_options.sort_order`, `order_item_options.sort_order`, unique idempotency/version QR và `replaced_by_token_id`.
- 2026-12-20 — thêm `payment_qrs.transfer_reported_at`.
- 2026-12-21 — SePay reconciliation (`sepay_transactions`, 3 enum, `sessions.close_source`, `payment_qrs.transfer_code`/`bill_fingerprint`, `payments.confirmation_source`/`sepay_transaction_id`, composite FK), `cashier_shifts` (1 bảng, 1 enum) và `users.avatar_url`.
- 2026-12-27 — `bill_tabs`, `order_item_tab_moves`, `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định và bỏ `sessions.payment_reference`.
- Snapshot 2026-12-27: migration bill tabs đã apply trên Neon `seatly_db`; partial unique, CHECK và index đã apply theo tài liệu triển khai. `prisma validate`/`generate` pass; e2e API 72/72 case đạt qua các lần chạy; chưa có load test, CI e2e hay kiểm thử âm từng CHECK constraint vật lý.

Gate schema ban đầu đạt ngày 2026-12-16; các đợt triển khai hoàn tất đến 2026-12-27. Đợt hardening đóng ngày 2026-12-26 với README/demo guide/kịch bản theo vai trò, bộ ảnh chụp `.zen/shared/assets/screenshots/` và lệnh local `pnpm local:setup`/`pnpm local:start` (`D-046`); xem [roadmap](../../product/roadmap-implementation.md) và [hồ sơ hardening](../../../tasks/done/m5-hardening/m5-hardening.md). Danh sách mục còn mở nằm trong `schema-open-questions.md`.

## 9. Liên kết

- Quy tắc nghiệp vụ: [rules-business-rules.md](../../domain/rules-business-rules.md)
- Quyết định: [decisions-business-log.md](../../domain/decisions-business-log.md)
- Ràng buộc dữ liệu: [data-constraints.md](../../domain/data-constraints.md)
- Câu hỏi mở nghiệp vụ: [open-questions-business.md](../../domain/open-questions-business.md)
- ERD full (DBML): [erd-full.dbml](../diagrams/erd-full.dbml)
- ERD full (ảnh): [erd-full.png](../diagrams/erd-full.png) — rất rộng; nên zoom hoặc in A3
- ERD core (DBML): [erd-core.dbml](../diagrams/erd-core.dbml)
- ERD core (ảnh): [erd-core.png](../diagrams/erd-core.png)
