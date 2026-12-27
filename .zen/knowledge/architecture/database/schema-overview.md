---
title: Tổng quan schema cơ sở dữ liệu Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Tổng quan schema cơ sở dữ liệu Seatly

> TL;DR: Schema hiện tại có 25 bảng PostgreSQL, 18 enum (theo `apps/api/prisma/schema.prisma` và các migration SQL ngày 2026-12-27); FK, CHECK và partial index được tổng hợp chi tiết tại `schema-keys-indexes.md` và `schema-constraints.md`, gồm composite FK cho SePay và các quan hệ tab/cùng phiên. Prisma schema được materialize tại `apps/api/prisma/schema.prisma` và đã qua các migration init, transfer report, SePay reconciliation, cashier shifts, user avatar và bill tabs. `prisma validate`/`generate` đã pass; seed chạy thành công (3 quán, 70 bàn, 30 món có ảnh, các phiên có tab thanh toán) và các bộ e2e M1–M5 cùng các tính năng mở rộng đã được bổ sung. Bộ tài liệu này giải thích từng bảng, cột, quan hệ, index, ràng buộc và quy tắc nghiệp vụ đi kèm.

## 1. Phạm vi và trạng thái

Tài liệu mô tả thiết kế schema và các bổ sung đã chốt; cấu trúc hiện tại nằm ở `apps/api/prisma/schema.prisma`. Tính đến 2026-12-27:

- Đã có `apps/api/prisma/schema.prisma`, `prisma.config.ts` và Prisma `7.10.1` trong `apps/api`.
- `prisma validate` pass; Prisma Client đã generate vào `apps/api/src/generated/prisma` (ignored, không commit).
- Đã áp dụng 6 migration: `20261216000000_init` (21 bảng nền, 14 enum), `20261220000000_add_payment_qr_transfer_reported_at`, `20261221000000_sepay_reconciliation` (bảng `sepay_transactions`, enum nguồn xác nhận/đóng phiên/trạng thái SePay, cột QR `SQ`/`bill_fingerprint`, composite FK), `20261221010000_add_cashier_shifts` (bảng `cashier_shifts`, enum `CashierShiftStatus`), `20261221020000_add_user_avatar` (cột `users.avatar_url`) và `20261227000000_add_bill_tabs` (`bill_tabs`, `order_item_tab_moves`, `tab_id` trên `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định và bỏ `sessions.payment_reference`). Migration bill tabs đã áp dụng trên Neon `seatly_db`; tài liệu triển khai chỉ ghi nhận migration SePay/cashier shifts/avatar áp dụng trên dev/staging/production.
- Đã chạy seed: 3 quán (A/C 30 bàn, B demo 10 bàn), 30 món (đã có ảnh minh họa), 27 tuỳ chọn, 4 phiên (mỗi phiên có tab thanh toán), 7 order item; M5 bổ sung `db:reset-demo` để reset 3 tenant seed A/B/C rồi seed lại.
- Đã có `prisma migrate status` (up to date) và các kiểm thử tenant; mã nguồn hiện có 10 suite với 72 case e2e; đợt chạy ngày 27/12/2026 đạt 71/72 ở lần chạy full đầu do một assertion schema `menu-tables`, sau khi sửa đã chạy lại suite đó 9/9 — tổng 72/72 case đã đạt qua các lần chạy (xem [hồ sơ multi-tab](../../../tasks/done/multi-tab-billing/multi-tab-billing.md)); mốc lịch sử ngày 26/12/2026 vẫn là 10/10 suite, 69/69 test ([hồ sơ M5](../../../tasks/done/m5-hardening/m5-hardening.md)).
- Nguồn cấu trúc hiện tại là `apps/api/prisma/schema.prisma` và migration SQL; `knowledge/architecture/diagrams/erd-full.dbml`/`erd-core.dbml` đã được đồng bộ ngày 27/12/2026 theo schema 25 bảng (gồm `bill_tabs`/`order_item_tab_moves`); các quyết định nghiệp vụ nằm trong `D-001`–`D-047`.
- Prisma schema là nguồn cấu trúc hiện tại khi đã materialize; bộ tài liệu này giải thích kèm và cần cập nhật khi có migration mới.

Cập nhật 2026-12-21/26: SePay đã triển khai, kiểm thử bằng webhook ký mô phỏng và kiểm chứng ở local bằng 2 giao dịch chuyển khoản thật qua SePay; sau deploy, staging kiểm chứng thêm một giao dịch thật 5.000 đ, production xác nhận webhook và xử lý ngoại lệ `REVIEW`. Chức năng đối soát giao dịch, chốt ca thu ngân, quản lý tài khoản nhân viên, chuyển bàn, điều phối bếp nâng cao (gom món, cảnh báo đông, hiệu suất bếp) và ảnh đại diện cũng đã có trong mã nguồn. Các quy tắc chưa triển khai (`P`/`S`/`F`) hoặc chưa kiểm chứng vẫn là **ý định đã chấp nhận**, không phải hành vi quan sát được.

### 1.1. Schema là baseline sống

Cấu trúc 25 bảng hiện tại là baseline sống cho phạm vi và bối cảnh hiện tại, không phải hợp đồng bất biến hay nguồn tham chiếu duy nhất cho toàn bộ hệ thống. Khi yêu cầu nghiệp vụ, quy mô dữ liệu, ràng buộc kỹ thuật hoặc cách vận hành thay đổi, schema sẽ cần được xem xét, điều chỉnh và tối ưu lại.

Coi đây là việc bình thường của thiết kế, không phải ngoại lệ. Chủ động rà soát khi có tín hiệu mới — yêu cầu từ người dùng, dữ liệu thực tế, hiệu năng, chi phí vận hành hoặc thay đổi công nghệ — thay vì chờ đến khi buộc phải sửa.

Mỗi thay đổi vẫn cần kiểm soát: ghi quyết định mới (`D-*`), cập nhật quy tắc (`BR-*`) nếu có, viết migration, chạy kiểm thử và cập nhật lại bộ tài liệu này. Khi tài liệu lệch với schema đã materialize, Prisma schema và migration đã áp dụng là nguồn cấu trúc hiện tại; bộ tài liệu này là bản giải thích đi kèm và phải được sửa theo.

## 2. Cách đọc bộ tài liệu

| Tài liệu                          | Trả lời câu hỏi                                                  |
| --------------------------------- | ---------------------------------------------------------------- |
| `schema-identity-tenancy.md`      | Tài khoản, quán, membership, cấu hình và hạn mức                 |
| `schema-menu.md`                  | Bàn, danh mục, món và tuỳ chọn món                               |
| `schema-sessions.md`              | Phiên phục vụ và lịch sử chuyển bàn                              |
| `schema-orders.md`                | Batch gửi món, dòng món, tuỳ chọn snapshot và lịch sử trạng thái |
| `schema-service-payment-audit.md` | Yêu cầu từ khách, thanh toán, QR, SePay, chốt ca và audit        |
| `schema-relationships.md`         | Toàn bộ quan hệ, cardinality và cách cô lập tenant               |
| `schema-keys-indexes.md`          | Khóa, unique, partial index và index hiệu năng                   |
| `schema-constraints.md`           | Check constraint, unique đề xuất và hành vi FK                   |
| `schema-business-rules.md`        | Mã `BR-*`/`D-*` ánh xạ vào bảng, cột và tầng thực thi            |
| `schema-open-questions.md`        | Điểm còn mở, khoảng trống của DBML và checklist materialize      |

Khi cần tra một bảng, đọc file nhóm trước, rồi mở file quan hệ hoặc index nếu cần chi tiết liên bảng.

## 3. Nguồn và mức độ chắc chắn

| Nguồn                           | Vai trò                                                                    | Ghi chú                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `decisions-business-log.md`     | Quyết định đã chấp nhận `D-001..D-047`                                     | Không sửa lịch sử quyết định; ghi chú phạm vi mới ở `D-047`                                                                                       |
| `rules-business-rules.md`       | Quy tắc `BR-001..BR-127`                                                   | Authoritative cho ý định thiết kế                                                                                                                 |
| `data-constraints.md`           | Quy mô, PII, kiểu dữ liệu, quy ước                                         | Authoritative cho ràng buộc dữ liệu                                                                                                               |
| `apps/api/prisma/schema.prisma` | Cấu trúc Prisma đã materialize và validate                                 | Nguồn cấu trúc hiện tại                                                                                                                           |
| `erd-full.dbml`                 | ERD tổng hợp schema đích (25 bảng, gồm `bill_tabs`/`order_item_tab_moves`) | Đã đồng bộ DBML/PNG ngày 27/12/2026 theo schema 25 bảng, 18 enum; CHECK/partial index nằm trong migration SQL, gồm `20261227000000_add_bill_tabs` |
| Brief rev2 của `data-architect` | Default, check, index và các quyết định 1A/2A/3A                           | Đã chốt trong phiên thiết kế 2026-12-02                                                                                                           |

Brief rev2 là input thiết kế, không phải file trong repo. Các điểm đã chốt được tóm tắt trong bộ tài liệu này; điểm chưa thấy trong DBML được đánh dấu rõ là **Đề xuất** hoặc **Mở**, không mặc định là đã có.

Cách ghi trong bộ tài liệu:

- **Chốt**: có trong `D-*`, `BR-*`, `data-constraints` hoặc brief rev2.
- **Suy ra**: hệ quả trực tiếp từ DBML hoặc quan hệ đã có.
- **Đề xuất**: chi tiết kỹ thuật hợp lý nhưng chưa được chốt; phần đã áp dụng khi materialize nằm ở mục 8, phần còn lại theo dõi ở `schema-open-questions.md`.
- **Mở**: chưa có quyết định, nằm trong `schema-open-questions.md`.

## 4. Quy ước chung

- Khóa chính dùng `uuid`; khóa ngoại cùng kiểu với khóa chính được tham chiếu.
- Các bảng nghiệp vụ con mang `restaurant_id`; `restaurants` là gốc tenant (dùng `id`), `users` và `refresh_tokens` là bảng toàn cục, `order_item_options` suy ra tenant qua `order_items`.
- Tiền dùng `integer` VND; tên cột kết thúc bằng `_vnd`.
- Thời gian dùng `timestamptz`; báo cáo tính theo `Asia/Ho_Chi_Minh`.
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

| Nhóm                  | Bảng                          | Vai trò                                                                    |
| --------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| Danh tính và tenant   | `users`                       | Tài khoản đăng nhập toàn cục, gồm `avatar_url`                             |
| Danh tính và tenant   | `refresh_tokens`              | Refresh token đã hash, TTL và thu hồi                                      |
| Danh tính và tenant   | `restaurants`                 | Quán, trạng thái hoạt động                                                 |
| Danh tính và tenant   | `restaurant_settings`         | Capacity bếp, buffer, ngưỡng đông, cảnh báo phiên                          |
| Danh tính và tenant   | `restaurant_limits`           | Hạn mức bàn, món, nhân viên                                                |
| Danh tính và tenant   | `restaurant_payment_accounts` | Tài khoản nhận tiền VietQR/SePay                                           |
| Danh tính và tenant   | `memberships`                 | Vai trò của một user trong một quán                                        |
| Thực đơn và bàn       | `dining_tables`               | Bàn và token QR tĩnh                                                       |
| Thực đơn và bàn       | `menu_categories`             | Danh mục món                                                               |
| Thực đơn và bàn       | `menu_items`                  | Món, giá, thời gian chuẩn bị, trạng thái bán                               |
| Thực đơn và bàn       | `menu_options`                | Tuỳ chọn phẳng gắn trực tiếp vào món                                       |
| Phiên và đơn          | `sessions`                    | Phiên phục vụ của một bàn, đơn vị vận hành/bếp, gồm metadata đóng tổng hợp |
| Phiên và đơn          | `bill_tabs`                   | Tab thanh toán (nhóm khách) thuộc phiên, đơn vị hóa đơn/QR/khoản thu       |
| Phiên và đơn          | `session_table_moves`         | Lịch sử chuyển bàn trong phiên                                             |
| Phiên và đơn          | `order_batches`               | Nhóm món của một lần gửi theo phiên, có idempotency key                    |
| Phiên và đơn          | `order_items`                 | Dòng món thuộc một tab, snapshot và hạn chót bếp                           |
| Phiên và đơn          | `order_item_options`          | Snapshot tuỳ chọn của dòng món                                             |
| Phiên và đơn          | `order_item_status_history`   | Lịch sử chuyển trạng thái món                                              |
| Phiên và đơn          | `order_item_tab_moves`        | Lịch sử chuyển món giữa các tab trong phiên                                |
| Dịch vụ và thanh toán | `service_requests`            | `CALL_STAFF` theo phiên hoặc `REQUEST_BILL` theo tab                       |
| Dịch vụ và thanh toán | `payments`                    | Khoản thanh toán duy nhất của tab, gồm nguồn xác nhận                      |
| Dịch vụ và thanh toán | `payment_qrs`                 | QR VietQR theo tab, có version, mã `SQ`, fingerprint và thời điểm vô hiệu  |
| Dịch vụ và thanh toán | `sepay_transactions`          | Giao dịch ngân hàng đã xác thực, chờ giao/đối soát/áp dụng/loại bỏ         |
| Dịch vụ và thanh toán | `cashier_shifts`              | Ca thu ngân chung của quán và snapshot doanh thu/tiền mặt khi chốt         |
| Dịch vụ và thanh toán | `audit_logs`                  | Nhật ký thay đổi cấu hình, món, bàn, nhân viên                             |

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
| `SessionCloseSource`        | `MANUAL`, `SEPAY`                                                                                                              | `sessions.close_source`                           |
| `SepayTransactionStatus`    | `WAITING_SERVICE`, `REVIEW`, `APPLIED`, `DISMISSED`                                                                            | `sepay_transactions.status`                       |
| `CashierShiftStatus`        | `OPEN`, `CLOSED`                                                                                                               | `cashier_shifts.status`                           |
| `AuditEntityType`           | `RESTAURANT_SETTINGS`, `RESTAURANT_PAYMENT_ACCOUNT`, `MEMBERSHIP`, `DINING_TABLE`, `MENU_CATEGORY`, `MENU_ITEM`, `MENU_OPTION` | `audit_logs.entity_type`                          |
| `AuditAction`               | `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR`                                                                               | `audit_logs.action`                               |

`SessionStatus`, `SessionCloseReason`, `PaymentConfirmationSource`, `SepayTransactionStatus`, `CashierShiftStatus` và `OrderItemStatus` là các enum quan trọng nhất; state machine chi tiết nằm trong `schema-business-rules.md`.

## 7. Invariant cấp schema

1. Mỗi bàn có tối đa một phiên `OPEN`; enforce bằng partial unique index trên `sessions(table_id) WHERE status = 'OPEN'`.
2. Mỗi phiên có ít nhất một tab `OPEN`; mỗi tab có số thứ tự duy nhất trong phiên, ví dụ unique `(session_id, number)` trên `bill_tabs`.
3. Mỗi tab có tối đa một khoản thanh toán; enforce bằng unique `payments(tab_id)`. Một phiên có thể có nhiều khoản thu cho các tab khác nhau.
4. `CALL_STAFF` tối đa một yêu cầu mở mỗi phiên; `REQUEST_BILL` tối đa một yêu cầu mở mỗi tab; enforce bằng hai partial unique trên `service_requests`.
5. Mỗi lần gửi món có một idempotency key; unique theo phiên để chặn gửi trùng.
6. Mỗi dòng món thuộc đúng một tab (`order_items.tab_id`, composite FK cùng phiên) và giữ snapshot tên, giá, tuỳ chọn, ghi chú; không đọc lại giá hiện tại.
7. Không xoá cứng món hoặc bàn; chỉ đổi trạng thái.
8. Cô lập tenant bằng service scoping và integration test; composite FK đã bổ sung cho SePay/payments/tab, các quan hệ khác vẫn là single-column FK.
9. Mọi thay đổi cấu hình, tài khoản nhận tiền, tài khoản nhân viên, món, bàn, tuỳ chọn thuộc phạm vi audit phải ghi `audit_logs`.
10. Mỗi tab có tối đa một QR còn hiệu lực; enforce bằng partial unique `payment_qrs(tab_id) WHERE invalidated_at IS NULL`; mỗi phiên bản QR có `transfer_code` `SQ` unique.
11. Mỗi giao dịch ngân hàng (`provider_transaction_id`) chỉ lưu một lần; mỗi giao dịch chỉ sinh tối đa một khoản thanh toán (`payments.sepay_transaction_id` unique); nguồn `SEPAY` bắt buộc `VIETQR`/`EXACT`/không có người xác nhận.
12. Mỗi quán có tối đa một ca thu ngân `OPEN`; enforce bằng partial unique `cashier_shifts(restaurant_id) WHERE status = 'OPEN'`.

## 8. Trạng thái materialize

Đã làm ngày 2026-12-16:

- Chốt vị trí schema: `apps/api/prisma/schema.prisma`.
- Materialize đủ 21 bảng nền, 14 enum nền, quan hệ và các bổ sung: `users.password_hash`; timestamps `timestamptz(3)`; `sessions.opened_at`/`opened_by_membership_id`/`closed_by_membership_id`/`close_note`; `dining_tables.capacity`; `order_items.created_at`; `order_item_status_history.note`/`actor_membership_id`; `payments.reconciliation_note`/`confirmed_by_membership_id`; `audit_logs.old_values`/`new_values`; `menu_options.sort_order`; `order_item_options.sort_order`; unique idempotency/version QR; `replaced_by_token_id` cho refresh token.
- Ngày 2026-12-20 bổ sung `payment_qrs.transfer_reported_at` (migration `20261220000000_add_payment_qr_transfer_reported_at`).
- Ngày 2026-12-21 bổ sung SePay reconciliation (`sepay_transactions`, 3 enum, `sessions.close_source`, `payment_qrs.transfer_code`/`bill_fingerprint`, `payments.confirmation_source`/`sepay_transaction_id`, composite FK), `cashier_shifts` (1 bảng, 1 enum) và `users.avatar_url` (`20261221020000_add_user_avatar`). Ngày 2026-12-27, migration `20261227000000_add_bill_tabs` bổ sung `bill_tabs`, `order_item_tab_moves`, `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định và bỏ `sessions.payment_reference`; migration đã apply trên Neon `seatly_db`.
- `prisma validate` pass; Prisma Client generate pass vào `apps/api/src/generated/prisma`.
- Các partial unique, CHECK constraint, expression index và partial index đã được apply trên Neon `seatly_db` và các môi trường deploy theo tài liệu triển khai.

M0 đã đạt gate ngày 2026-12-16; M1–M4 hoàn tất; M5 đã đóng ngày 26/12/2026 với README/demo guide/kịch bản theo vai trò, bộ ảnh chụp `.zen/shared/assets/screenshots/` và lệnh chạy local `pnpm local:setup` / `pnpm local:start` (`D-046`). Các ràng buộc và invariant chính đã được kiểm chứng qua e2e M1–M5 cùng các bộ kiểm thử bổ sung; kiểm thử âm từng CHECK constraint vật lý đầy đủ, load test/CI e2e vẫn chưa làm. Xem [roadmap](../../product/roadmap-implementation.md) và [m5-hardening](../../../tasks/done/m5-hardening/m5-hardening.md).

Danh sách đầy đủ nằm trong `schema-open-questions.md`.

## 9. Liên kết

- Quy tắc nghiệp vụ: [rules-business-rules.md](../../domain/rules-business-rules.md)
- Quyết định: [decisions-business-log.md](../../domain/decisions-business-log.md)
- Ràng buộc dữ liệu: [data-constraints.md](../../domain/data-constraints.md)
- Câu hỏi mở nghiệp vụ: [open-questions-business.md](../../domain/open-questions-business.md)
- ERD full (DBML): [erd-full.dbml](../diagrams/erd-full.dbml)
- ERD full (ảnh): [erd-full.png](../diagrams/erd-full.png) — rất rộng; nên zoom hoặc in A3
- ERD core (DBML): [erd-core.dbml](../diagrams/erd-core.dbml)
- ERD core (ảnh): [erd-core.png](../diagrams/erd-core.png)
