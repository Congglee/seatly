---
title: Câu hỏi mở và khoảng trống của schema
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Câu hỏi mở và khoảng trống của schema

> TL;DR: Ngày 2026-12-16, các quyết định schema đã chốt, `apps/api/prisma/schema.prisma` hợp lệ, migration đã apply trên Neon `seatly_db` (branch `development`), seed chạy và integration test tenant skeleton pass. Ngày 2026-12-27, schema có 25 bảng, 18 enum và 6 migration; DBML/diagram đã đồng bộ theo schema 25 bảng, gồm mô hình tab; các tính năng mở rộng đã xong phần code. Các mục `P`/`S`, `OQ-07` và giao dịch SePay khớp phiên trên production vẫn ngoài phạm vi đóng. `last_verified` 2027-01-01 chỉ đối chiếu schema/migration/BR/D trong repo; trạng thái vận hành (Neon, deploy, e2e, SePay thật) giữ snapshot đã ghi, chưa kiểm chứng lại.

Tài liệu này ghi lại gap trước materialize, phần đã chốt, phần còn nợ và các mục chủ động defer. `schema.prisma` và migration là nguồn cấu trúc hiện tại; tài liệu này là bản giải thích kèm.

## 1. OQ-DB đã xử lý

| ID         | Quyết định                                                                                                                                                                                          | Tham chiếu                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `OQ-DB-07` | Không mở API/UI suspend quán; giữ enum `ACTIVE`/`SUSPENDED`, chỉ đặt qua seed/script vận hành; Owner không có quyền này                                                                             | Chốt 2026-12-16                      |
| `OQ-DB-08` | Access token 15 phút; refresh token 7 ngày; rotation mỗi lần refresh, token cũ có `revoked_at`; `refresh_tokens` có `created_at` và `replaced_by_token_id` unique                                   | `D-032`                              |
| `OQ-DB-09` | `bill_tabs.payment_reference` (trước ở `sessions`, chuyển theo `D-047`) dạng `^SL[0-9A-F]{12}$`, dài 14 ký tự, unique, sinh một lần khi mở tab; CHECK trong migration                               | Chốt 2026-12-16; cập nhật 2026-12-27 |
| `OQ-DB-11` | Defer `kitchen_shifts` khỏi baseline 21 bảng và MVP                                                                                                                                                 | Chốt 2026-12-16                      |
| `OQ-DB-13` | Lý do từ chối/huỷ là free text `order_item_status_history.note varchar(200)`, không tạo enum; bắt buộc non-blank với Kitchen/Employee/Owner                                                         | `D-031`                              |
| `OQ-DB-14` | `ABANDONED_UNPAID` = tab/phiên khách bỏ về không thanh toán, bill ghi đủ món của tab, không tạo `payments`; `VOIDED` = nhân viên huỷ phiên lỗi, bắt buộc `close_note`, không tính doanh thu/công nợ | `D-031`, `D-047`                     |

## 2. OQ nghiệp vụ liên quan

| ID      | Câu hỏi cốt lõi                                             | Trạng thái                                                                                                                                                                                                                                | Nguồn                                 |
| ------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `OQ-02` | QR bàn tĩnh có bị quét từ xa không?                         | Chấp nhận rủi ro; chưa có cơ chế chống lạm dụng; hướng phát triển ghi ở `open-questions-business.md`                                                                                                                                      | Giới hạn đã chấp nhận                 |
| `OQ-07` | Lưu trữ, sao lưu và xóa dữ liệu thế nào?                    | Mở: chưa có retention/backup job; dữ liệu demo giữ toàn bộ; cần chốt thời hạn lưu/sao lưu/xóa/ẩn danh trước dữ liệu thật dài hạn                                                                                                          | `open-questions-business.md`          |
| `OQ-09` | Ngưỡng bếp 20 món/15 phút/buffer 5/capacity 2?              | Mở: giữ default; kiểm chứng trước khi hứa thời gian chờ với khách                                                                                                                                                                         | `open-questions-business.md`          |
| `OQ-10` | Chống gửi trùng batch thế nào?                              | Đã chốt: unique `order_batches(session_id, idempotency_key)`; retry cùng key trả batch cũ; chưa thêm `request_hash`                                                                                                                       | `D-034`                               |
| `OQ-11` | Quản lý phiên bản QR và số QR còn hiệu lực?                 | Đã chốt: unique `payment_qrs(tab_id, version)` và partial unique một QR còn hiệu lực mỗi tab; sinh lại QR vô hiệu QR cũ trong transaction                                                                                                 | `D-035`, điều chỉnh bởi `D-047`       |
| `OQ-12` | Xác nhận thanh toán đóng gì; có từ chối món sau thanh toán? | Đã chốt: xác nhận thanh toán đóng tab; phiên đóng khi tab cuối đóng; không từ chối món sau thanh toán                                                                                                                                     | `D-021`, điều chỉnh bởi `D-047`       |
| `OQ-14` | Xử lý khách bỏ về không thanh toán?                         | Đã chốt: dùng `ABANDONED_UNPAID`; báo cáo tách khoản này theo tab; chưa có workflow công nợ/đòi nợ                                                                                                                                        | `BR-071`, `D-047`                     |
| `OQ-17` | Tiền về trước khi giao đủ món thì ai hoàn tất?              | Đã giải quyết: khóa gọi thêm riêng tab; giao món cuối của tab kích hoạt kiểm tra lại và tự ghi thu/đóng tab nếu vẫn khớp; tab cuối đóng thì phiên đóng                                                                                    | `D-039`, `D-040`, `D-047`             |
| `OQ-18` | Nhận diện từng QR và nguồn xác nhận thế nào?                | Đã giải quyết: mã `SQ` riêng mỗi phiên bản QR, xác thực HMAC-SHA256 hoặc API Key, `provider_transaction_id` chống trùng, nguồn `MANUAL`/`SEPAY`; production đã nhận webhook thật nhưng chưa có giao dịch khớp phiên (snapshot 2026-12-27) | `D-042`, `D-043`; xác nhận 2026-12-21 |
| `OQ-19` | Ai xử lý giao dịch bất thường và kết thúc đối soát?         | Đã giải quyết: chỉ `Owner` xem/kết thúc ngoại lệ kèm lý do; `Employee` thấy cảnh báo tại bàn, vẫn thu thủ công thường                                                                                                                     | `D-041`                               |
| `OQ-20` | Chốt ca thu ngân theo nguồn nào?                            | Đã chốt: một ca chung mỗi quán; doanh thu theo `Payment.confirmedAt`; cảnh báo riêng giao dịch SePay đang chờ                                                                                                                             | `D-044`                               |
| `OQ-21` | Ca mở quá hạn và breakdown qua ngày?                        | Đã chốt: cảnh báo khi sang ngày hoặc mở từ 16 giờ; không tự đóng ca; lịch sử qua ngày có breakdown doanh thu                                                                                                                              | `D-045`                               |

## 3. Bổ sung đã đưa vào schema Prisma

- Auth/tenant: `users.password_hash`, `users.avatar_url`; timestamps `created_at`/`updated_at`; `refresh_tokens.created_at` + `replaced_by_token_id`; defaults cho `restaurant_settings`, `restaurant_limits`, `membership.status`; FK `RESTRICT`.
- Bàn/thực đơn: `dining_tables.capacity` nullable; `menu_options.sort_order`; timestamps mutable; chưa thêm `menu_categories.sort_order`/`is_active`.
- Phiên/đơn: `sessions.opened_at`, `opened_by_type`, `opened_by_membership_id`, `closed_by_membership_id`, `close_note`, `close_source`; `updated_at`; `bill_tabs` (nhãn, số thứ tự, `payment_reference`, trạng thái/đóng tab theo phiên); `order_items.tab_id`; `order_item_tab_moves`; `order_items.created_at`/`updated_at`; snapshot option có `sort_order`; unique `(order_item_id, option_id)`.
- Lịch sử món: `order_item_status_history.note`, `actor_membership_id`, `actor_type`; CHECK cặp actor và lý do trong migration init SQL.
- Yêu cầu/thanh toán/audit: `service_requests` có `tab_id` nullable (`CALL_STAFF` null, `REQUEST_BILL` bắt buộc), actor nhận/đóng, không có `cancelled_reason`; `payments` có `tab_id` unique, `reconciliation_note`, `confirmed_by_membership_id` (nullable với nguồn `SEPAY`), `confirmation_source`, `sepay_transaction_id`; `audit_logs` có `old_values`/`new_values` JSONB; `payment_qrs` có `tab_id`, version/active unique theo tab ở migration, `transfer_reported_at`, `transfer_code`, `bill_fingerprint`.
- Bảng vận hành: `sepay_transactions` (trạng thái `WAITING_SERVICE`/`REVIEW`/`APPLIED`/`DISMISSED`, composite FK tới QR), `cashier_shifts` (snapshot doanh thu/tiền mặt, unique một ca `OPEN` mỗi quán).
- Kiểu dữ liệu: mọi timestamp dùng `@db.Timestamptz(3)`; ID `uuid` default `gen_random_uuid()`.
- Prisma: `apps/api/prisma/schema.prisma`; generator `prisma-client` xuất vào `apps/api/src/generated/prisma` (ignored), `moduleFormat = "cjs"`; cấu hình CLI ở `apps/api/prisma.config.ts`.
- Migration `20261227000000_add_bill_tabs` chuyển `payment_reference` khỏi `sessions` sang `bill_tabs` và backfill mỗi phiên cũ thành tab số 1.

## 4. Constraint đã bổ sung trong SQL migration

Các constraint phần Prisma schema không biểu diễn trực tiếp nằm trong 6 migration SQL; danh sách đầy đủ ở [schema-constraints.md](./schema-constraints.md). Trạng thái apply vận hành ghi ở ghi chú cuối mục 6.

- Partial unique: một phiên `OPEN` mỗi bàn; một `CALL_STAFF` mở mỗi phiên và một `REQUEST_BILL` mở mỗi tab; một QR còn hiệu lực mỗi tab; một Owner `ACTIVE` mỗi quán; tên bàn `ACTIVE` unique theo quán với `lower(btrim(name))`; một ca thu ngân `OPEN` mỗi quán.
- Partial index: hàng đợi bếp `order_items(restaurant_id, due_at, created_at) WHERE status IN ('PENDING','ACCEPTED','PREPARING')`; hàng đợi review SePay `sepay_transactions(restaurant_id, received_at DESC, id DESC) WHERE status = 'REVIEW'`.
- CHECK: settings/limits/menu/order/payment amounts; format `SL`/`SQ`; email lowercase; capacity dương; `from_table_id <> to_table_id` và `from_tab_id <> to_tab_id`; actor/membership pairing; lý do non-blank khi staff/kitchen reject/cancel; `reconciliation_note` non-blank khi thiếu/thừa; trạng thái phiên/tab khớp `closed_at`/`close_reason`/`close_source`/`closed_by`; `VOIDED` có `close_note`; history `from_status <> to_status`; QR `version >= 1`, `amount_vnd > 0`, cặp `transfer_code`/`bill_fingerprint`; `payments_confirmation_source_check`; CHECK trạng thái/số tiền `sepay_transactions`; CHECK tổng/trạng thái `cashier_shifts`; CHECK `service_requests_tab_scope_check` cho `CALL_STAFF`/`REQUEST_BILL`.
- Ghi chú nghiệp vụ: đóng tab thì đóng băng mutation của item thuộc tab, tab `CLOSED` không còn trong kitchen queue, đóng tab hủy `REQUEST_BILL` còn mở của tab; phiên chỉ đóng khi mọi tab đóng, đóng phiên hủy service request còn mở. Mỗi tab `PAYMENT_CONFIRMED` có đúng một payment; tab `ABANDONED_UNPAID`/`VOIDED` không có payment; phiên `ABANDONED_UNPAID` không có payment, phiên `PAYMENT_CONFIRMED` có thể có nhiều payment cho các tab khác nhau. Tab `SEPAY` bắt buộc payment `VIETQR`/`EXACT` và không có người xác nhận.

## 5. Chủ động defer khỏi M0

- Composite tenant FK cho mọi bảng/RLS (giữ `D-025`: service scoping + integration test; đã có composite FK cho tab và SePay).
- `kitchen_shifts` (khác với `cashier_shifts` đã triển khai); `menu_categories.sort_order`/`is_active`; rush workflow (`is_rushed` reason); audit mở rộng phiên/đơn/thanh toán; audit before/after cho phần còn lại.
- `order_batches.request_hash`; `payment_qrs.expires_at`; unique tên món/danh mục/tuỳ chọn; refresh-chain traversal/family revoke.
- `AuditEntityType.RESTAURANT`; bảng permission/device/payment gateway của schema tham chiếu.

## 6. Checklist materialize

1. [x] Chốt các mục gap và OQ-DB chặn schema (2026-12-16).
2. [x] Chốt vị trí `apps/api/prisma/schema.prisma`.
3. [x] Cài Prisma 7.10.1, viết schema và cấu hình `prisma.config.ts`.
4. [x] Chạy `prisma validate` và `prisma generate` thành công.
5. [x] Viết migration SQL đầu tiên kèm partial unique/CHECK/index bổ sung.
6. [x] Chạy migration trên database sạch `seatly_db` (Neon, branch `development`); `prisma migrate status` báo up to date.
7. [x] Viết seed 3 quán (A/C 30 bàn, B demo 10 bàn), 30 món, 27 tuỳ chọn, 4 phiên (mỗi phiên có tab), 7 order item, 3 payment; `prisma db seed` chạy thành công. Script `db:reset-sample` reset 3 tenant seed A/B/C rồi seed lại.
8. [x] Viết integration test tenant skeleton (`tenant-isolation.e2e-spec.ts`): 4 test pass.
9. [x] Cập nhật bằng chứng và đánh dấu materialize hoàn thành trong roadmap ngày 2026-12-16.
10. [x] Áp dụng migration `20261220000000_add_payment_qr_transfer_reported_at` (cột nullable `payment_qrs.transfer_reported_at`) ngày 2026-12-20.
11. [x] Áp dụng migration `20261221000000_sepay_reconciliation` (SePay transaction, nguồn xác nhận/đóng phiên, mã QR `SQ`, `bill_fingerprint`, composite FK), `20261221010000_add_cashier_shifts` (ca thu ngân) và `20261221020000_add_user_avatar` (`users.avatar_url`) theo tài liệu triển khai dev/staging/production.
12. [x] Áp dụng migration `20261227000000_add_bill_tabs` (`bill_tabs`, `order_item_tab_moves`, `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định, bỏ `sessions.payment_reference`) ngày 2026-12-27 trên Neon `seatly_db`.

Ghi chú vận hành (snapshot đến 2026-12-27, chưa kiểm chứng lại ngày 2027-01-01):

- Migration/deploy: init apply qua Neon MCP transaction rồi đánh dấu bằng `prisma migrate resolve --applied 20261216000000_init`; `transfer_reported_at` apply qua `prisma migrate deploy`; SePay/ca thu ngân/avatar đã áp dụng trên dev/staging/production theo tài liệu triển khai; bill tabs mới ghi nhận trên Neon `seatly_db`, chưa ghi nhận deploy staging/production; `prisma migrate status` xác nhận schema up to date.
- Kiểm thử: bộ e2e API chuyển sang contract tab với 72 case (71/72 lần chạy full đầu; sửa assertion schema `menu-tables` và chạy lại 9/9; tổng 72/72 qua các lần chạy). UI Live đã kiểm chứng luồng chọn/tạo tab, cô lập món, chuyển món/cả đợt, checkout và SePay theo tab; các gap còn lại ở mục 5 và follow-up vận hành/auth/upload vẫn mở.

## 7. Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ gắn với schema](./schema-business-rules.md)
- [Câu hỏi mở nghiệp vụ](../../domain/open-questions-business.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Task database-design](../../../tasks/done/database-design/database-design.md)
