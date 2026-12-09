---
title: Tổng quan schema cơ sở dữ liệu Seatly
type: knowledge
status: active
updated: 2026-12-08
---

# Tổng quan schema cơ sở dữ liệu Seatly

> TL;DR: Schema rev2 gồm 21 bảng PostgreSQL, 14 enum và 37 quan hệ. Đây là thiết kế đã chốt ở mức ý định, chưa materialize vào Prisma, chưa chạy migration hay `prisma validate`. Bộ tài liệu này giải thích từng bảng, cột, quan hệ, index, ràng buộc và quy tắc nghiệp vụ đi kèm.

## 1. Phạm vi và trạng thái

Tài liệu mô tả **schema thiết kế**, không mô tả database đang chạy. Tính đến 2026-12-08:

- Chưa có `prisma/schema.prisma` trong repo.
- Prisma CLI chưa được cài; `prisma validate`, migration và seed chưa chạy.
- Chưa có code ứng dụng hay kết nối database thật.
- Nguồn cấu trúc hiện tại là `knowledge/architecture/diagrams/erd-full.dbml` (21 bảng) và bản core 12 bảng `erd-core.dbml`.
- Các quyết định thiết kế rev2 được ghi trong `D-023..D-028`, `BR-101..BR-103` và brief rev2 của `data-architect` ngày 2026-12-02.

Vì vậy, mọi phát biểu về hành vi là **ý định đã chấp nhận**; chưa có hành vi runtime nào được kiểm chứng.

### 1.1. Schema là baseline sống

Cấu trúc 21 bảng hiện tại là baseline cho phạm vi và bối cảnh ngày 2026-12-08, không phải hợp đồng bất biến hay nguồn tham chiếu duy nhất cho toàn bộ hệ thống. Khi yêu cầu nghiệp vụ, quy mô dữ liệu, ràng buộc kỹ thuật hoặc cách vận hành thay đổi, schema sẽ cần được xem xét, điều chỉnh và tối ưu lại.

Coi đây là việc bình thường của thiết kế, không phải ngoại lệ. Chủ động rà soát khi có tín hiệu mới — yêu cầu từ người dùng, dữ liệu thực tế, hiệu năng, chi phí vận hành hoặc thay đổi công nghệ — thay vì chờ đến khi buộc phải sửa.

Mỗi thay đổi vẫn cần kiểm soát: ghi quyết định mới (`D-*`), cập nhật quy tắc (`BR-*`) nếu có, viết migration, chạy kiểm thử và cập nhật lại bộ tài liệu này. Khi tài liệu lệch với schema đã materialize, Prisma schema và migration đã áp dụng là nguồn cấu trúc hiện tại; bộ tài liệu này là bản giải thích đi kèm và phải được sửa theo.

## 2. Cách đọc bộ tài liệu

| Tài liệu                          | Trả lời câu hỏi                                                  |
| --------------------------------- | ---------------------------------------------------------------- |
| `schema-identity-tenancy.md`      | Tài khoản, quán, membership, cấu hình và hạn mức                 |
| `schema-menu.md`                  | Bàn, danh mục, món và tuỳ chọn món                               |
| `schema-sessions.md`              | Phiên phục vụ và lịch sử chuyển bàn                              |
| `schema-orders.md`                | Batch gửi món, dòng món, tuỳ chọn snapshot và lịch sử trạng thái |
| `schema-service-payment-audit.md` | Yêu cầu từ khách, thanh toán, QR và audit                        |
| `schema-relationships.md`         | Toàn bộ quan hệ, cardinality và cách cô lập tenant               |
| `schema-keys-indexes.md`          | Khóa, unique, partial index và index hiệu năng                   |
| `schema-constraints.md`           | Check constraint, unique đề xuất và hành vi FK                   |
| `schema-business-rules.md`        | Mã `BR-*`/`D-*` ánh xạ vào bảng, cột và tầng thực thi            |
| `schema-open-questions.md`        | Điểm còn mở, khoảng trống của DBML và checklist materialize      |

Khi cần tra một bảng, đọc file nhóm trước, rồi mở file quan hệ hoặc index nếu cần chi tiết liên bảng.

## 3. Nguồn và mức độ chắc chắn

| Nguồn                           | Vai trò                                          | Ghi chú                                 |
| ------------------------------- | ------------------------------------------------ | --------------------------------------- |
| `decisions-business-log.md`     | Quyết định đã chấp nhận `D-001..D-028`           | Không sửa lịch sử quyết định            |
| `rules-business-rules.md`       | Quy tắc `BR-001..BR-103`                         | Authoritative cho ý định thiết kế       |
| `data-constraints.md`           | Quy mô, PII, kiểu dữ liệu, quy ước               | Authoritative cho ràng buộc dữ liệu     |
| `erd-full.dbml`                 | Cấu trúc bảng/cột/khóa/ref hiện có               | Design artifact, không phải runtime     |
| Brief rev2 của `data-architect` | Default, check, index và các quyết định 1A/2A/3A | Đã chốt trong phiên thiết kế 2026-12-02 |

Brief rev2 là input thiết kế, không phải file trong repo. Các điểm đã chốt được tóm tắt trong bộ tài liệu này; điểm chưa thấy trong DBML được đánh dấu rõ là **Đề xuất** hoặc **Mở**, không mặc định là đã có.

Cách ghi trong bộ tài liệu:

- **Chốt**: có trong `D-*`, `BR-*`, `data-constraints` hoặc brief rev2.
- **Suy ra**: hệ quả trực tiếp từ DBML hoặc quan hệ đã có.
- **Đề xuất**: chi tiết kỹ thuật hợp lý nhưng chưa được chốt; phải xác nhận trước khi materialize.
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
| Batch          | Một lần gửi món; không có trạng thái riêng                     |
| Snapshot       | Giá trị được chép tại thời điểm gửi, không đọc lại nguồn       |
| Partial unique | Unique chỉ áp dụng trên các dòng thoả điều kiện                |
| EDD / ETA      | Hạn chót nội bộ của bếp / khoảng thời gian khách thấy          |
| Hao hụt        | Món bị từ chối hoặc huỷ sau khi đã nhận/làm; suy ra từ lịch sử |

Bảng đầy đủ cho thuật ngữ nghiệp vụ và kỹ thuật: [glossary-seatly.md](../../glossary-seatly.md) và [glossary-engineering.md](../../glossary-engineering.md).

## 5. Bản đồ 21 bảng

| Nhóm                  | Bảng                          | Vai trò                                           |
| --------------------- | ----------------------------- | ------------------------------------------------- |
| Danh tính và tenant   | `users`                       | Tài khoản đăng nhập toàn cục                      |
| Danh tính và tenant   | `refresh_tokens`              | Refresh token đã hash, TTL và thu hồi             |
| Danh tính và tenant   | `restaurants`                 | Quán, trạng thái hoạt động                        |
| Danh tính và tenant   | `restaurant_settings`         | Capacity bếp, buffer, ngưỡng đông, cảnh báo phiên |
| Danh tính và tenant   | `restaurant_limits`           | Hạn mức bàn, món, nhân viên                       |
| Danh tính và tenant   | `restaurant_payment_accounts` | Tài khoản nhận tiền VietQR                        |
| Danh tính và tenant   | `memberships`                 | Vai trò của một user trong một quán               |
| Thực đơn và bàn       | `dining_tables`               | Bàn và token QR tĩnh                              |
| Thực đơn và bàn       | `menu_categories`             | Danh mục món                                      |
| Thực đơn và bàn       | `menu_items`                  | Món, giá, thời gian chuẩn bị, trạng thái bán      |
| Thực đơn và bàn       | `menu_options`                | Tuỳ chọn phẳng gắn trực tiếp vào món              |
| Phiên và đơn          | `sessions`                    | Phiên phục vụ của một bàn                         |
| Phiên và đơn          | `session_table_moves`         | Lịch sử chuyển bàn trong phiên                    |
| Phiên và đơn          | `order_batches`               | Nhóm món của một lần gửi, có idempotency key      |
| Phiên và đơn          | `order_items`                 | Dòng món với snapshot và hạn chót bếp             |
| Phiên và đơn          | `order_item_options`          | Snapshot tuỳ chọn của dòng món                    |
| Phiên và đơn          | `order_item_status_history`   | Lịch sử chuyển trạng thái món                     |
| Dịch vụ và thanh toán | `service_requests`            | Gọi nhân viên hoặc yêu cầu thanh toán             |
| Dịch vụ và thanh toán | `payments`                    | Khoản thanh toán duy nhất của phiên               |
| Dịch vụ và thanh toán | `payment_qrs`                 | QR VietQR có version và thời điểm vô hiệu         |
| Dịch vụ và thanh toán | `audit_logs`                  | Nhật ký thay đổi cấu hình, món, bàn, nhân viên    |

## 6. Enum

| Enum                   | Giá trị                                                                                                                        | Dùng ở                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `RestaurantStatus`     | `ACTIVE`, `SUSPENDED`                                                                                                          | `restaurants.status`                        |
| `StaffRole`            | `OWNER`, `EMPLOYEE`, `KITCHEN`                                                                                                 | `memberships.role`, `audit_logs.actor_role` |
| `MembershipStatus`     | `ACTIVE`, `INACTIVE`                                                                                                           | `memberships.status`                        |
| `DiningTableStatus`    | `ACTIVE`, `INACTIVE`                                                                                                           | `dining_tables.status`                      |
| `MenuItemStatus`       | `ACTIVE`, `SOLD_OUT`, `HIDDEN`                                                                                                 | `menu_items.status`                         |
| `SessionStatus`        | `OPEN`, `CLOSED`                                                                                                               | `sessions.status`                           |
| `SessionCloseReason`   | `PAYMENT_CONFIRMED`, `ABANDONED_UNPAID`, `VOIDED`                                                                              | `sessions.close_reason`                     |
| `OrderItemStatus`      | `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `REJECTED`, `CANCELLED`                                                 | `order_items.status`, lịch sử               |
| `ServiceRequestType`   | `CALL_STAFF`, `REQUEST_BILL`                                                                                                   | `service_requests.type`                     |
| `ServiceRequestStatus` | `PENDING`, `ACKNOWLEDGED`, `DONE`, `CANCELLED`                                                                                 | `service_requests.status`                   |
| `PaymentMethod`        | `CASH`, `VIETQR`                                                                                                               | `payments.method`                           |
| `ReconciliationStatus` | `EXACT`, `UNDERPAID`, `OVERPAID`                                                                                               | `payments.reconciliation`                   |
| `AuditEntityType`      | `RESTAURANT_SETTINGS`, `RESTAURANT_PAYMENT_ACCOUNT`, `MEMBERSHIP`, `DINING_TABLE`, `MENU_CATEGORY`, `MENU_ITEM`, `MENU_OPTION` | `audit_logs.entity_type`                    |
| `AuditAction`          | `CREATE`, `UPDATE`, `STATUS_CHANGE`, `ROTATE_QR`                                                                               | `audit_logs.action`                         |

`SessionStatus`, `SessionCloseReason` và `OrderItemStatus` là các enum quan trọng nhất; state machine chi tiết nằm trong `schema-business-rules.md`.

## 7. Invariant cấp schema

1. Mỗi bàn có tối đa một phiên `OPEN`; enforce bằng partial unique index trên `sessions(table_id) WHERE status = 'OPEN'`.
2. Mỗi phiên có tối đa một khoản thanh toán; enforce bằng unique `payments(session_id)`.
3. Mỗi phiên có tối đa một yêu cầu mở cho mỗi loại; enforce bằng partial unique trên `service_requests(session_id, type) WHERE status IN ('PENDING', 'ACKNOWLEDGED')`.
4. Mỗi lần gửi món có một idempotency key; unique theo phiên để chặn gửi trùng.
5. Mỗi dòng món giữ snapshot tên, giá, tuỳ chọn và ghi chú; không đọc lại giá hiện tại của món.
6. Không xoá cứng món hoặc bàn; chỉ đổi trạng thái.
7. Cô lập tenant bằng service scoping và integration test; composite FK là hardening, chưa dùng ở v1.
8. Mọi thay đổi cấu hình, món, bàn, tuỳ chọn, nhân viên thuộc phạm vi audit phải ghi `audit_logs`.

## 8. Trước khi materialize

Các việc sau chưa làm và không được coi là đã xong:

- Chốt vị trí schema: `apps/api/prisma/schema.prisma` sau khi scaffold, hoặc `prisma/schema.prisma` tạm.
- Bổ sung các cột còn thiếu so với quy tắc: `sessions.opened_at`, `order_items.created_at`, `order_item_status_history.note`, lý do thiếu/thừa trong `payments`, before/after trong `audit_logs`, `menu_options.sort_order`, `order_item_options.sort_order`.
- Chốt mô hình auth: `users.password_hash` và vòng đời refresh token.
- Viết Prisma schema đầy đủ, chạy `prisma validate`, rồi mới viết migration và seed.
- Kiểm thử integration cho cô lập tenant, partial unique và state machine.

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
