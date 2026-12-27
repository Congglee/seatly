---
title: Câu hỏi mở và khoảng trống của schema
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Câu hỏi mở và khoảng trống của schema

> TL;DR: Gate M0 đã đạt ngày 2026-12-16: các quyết định schema đã chốt, `apps/api/prisma/schema.prisma` hợp lệ, migration đã apply trên Neon database `seatly_db` (branch `development`), seed chạy thành công và integration test tenant skeleton pass. Cập nhật 2026-12-27: M1–M5 cùng các tính năng mở rộng đã hoàn tất phần code; đã có thêm các migration `20261220000000_add_payment_qr_transfer_reported_at`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar` và `20261227000000_add_bill_tabs`; schema Prisma hiện có 25 bảng, 18 enum, các constraint chi tiết ở `schema-keys-indexes.md`/`schema-constraints.md`. DBML/diagram đã được đồng bộ ngày 27/12/2026 theo schema 25 bảng, gồm mô hình tab. M5 đã đóng ngày 26/12/2026 với bộ ảnh minh họa và lệnh chạy local; các mục `P`/`S`, `OQ-07` và giao dịch SePay khớp phiên trên production vẫn ngoài phạm vi đóng.

Tài liệu này ban đầu là danh sách gap trước materialize. Sau khi chốt ngày 2026-12-16, nó ghi lại các quyết định đã xử lý, phần còn nợ và các mục chủ động defer. Prisma schema và migration đã áp dụng là nguồn cấu trúc hiện tại; tài liệu này là bản giải thích kèm.

## 1. OQ-DB đã xử lý

| ID         | Quyết định                                                                                                                                                                                    | Tham chiếu                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `OQ-DB-07` | MVP không mở API/UI suspend quán; giữ enum `ACTIVE`/`SUSPENDED`, chỉ đặt qua seed/script vận hành; không cấp quyền này cho Owner                                                              | Quyết định M0 2026-12-16                      |
| `OQ-DB-08` | Access token 15 phút; refresh token 7 ngày; rotation mỗi lần refresh, token cũ bị `revoked_at`; `refresh_tokens` có `created_at` và `replaced_by_token_id` unique                             | D-032                                         |
| `OQ-DB-09` | `bill_tabs.payment_reference` (trước là `sessions.payment_reference`, chuyển theo `D-047`) format `^SL[0-9A-F]{12}$`, dài 14 ký tự, sinh một lần khi mở tab; CHECK trong migration            | Quyết định M0 2026-12-16, cập nhật 2026-12-27 |
| `OQ-DB-11` | Defer `kitchen_shifts` khỏi baseline 21 bảng và MVP                                                                                                                                           | Quyết định M0 2026-12-16                      |
| `OQ-DB-13` | Lý do từ chối/huỷ là free text `order_item_status_history.note varchar(200)`; không tạo enum lý do; bắt buộc non-blank với Kitchen/Employee                                                   | D-031                                         |
| `OQ-DB-14` | `ABANDONED_UNPAID` = tab/phiên khách bỏ về không thanh toán, bill ghi đủ món của tab, không tạo `payments`; `VOIDED` = nhân viên huỷ phiên lỗi, có `close_note`, không tính doanh thu/công nợ | D-031, D-047                                  |

## 2. OQ nghiệp vụ liên quan

| ID      | Trạng thái hiện tại                                                                                                                                                        |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OQ-10` | Đã chốt D-034: unique `order_batches(session_id, idempotency_key)`; retry cùng key trả batch cũ; chưa thêm `request_hash` ở M0                                             |
| `OQ-11` | Đã chốt D-035, điều chỉnh theo D-047: unique `payment_qrs(tab_id, version)` và partial unique một QR còn hiệu lực cho mỗi tab; sinh lại QR vô hiệu QR cũ trong transaction |
| `OQ-14` | Dùng `ABANDONED_UNPAID`; báo cáo tách khoản này theo tab; chưa có workflow công nợ/đòi nợ                                                                                  |
| `OQ-02` | Chấp nhận rủi ro QR tĩnh bị quét từ xa; hướng phát triển ghi ở `open-questions-business.md`                                                                                |
| `OQ-07` | Chưa có retention/backup job; dữ liệu demo giữ toàn bộ                                                                                                                     |
| `OQ-09` | Ngưỡng 20 món/15 phút/buffer 5/capacity 2 giữ default; kiểm chứng khi demo                                                                                                 |

## 3. Bổ sung đã đưa vào schema Prisma

- Auth/tenant: `users.password_hash`, `users.avatar_url`; timestamps `created_at`/`updated_at`; `refresh_tokens.created_at` + `replaced_by_token_id`; defaults cho `restaurant_settings`, `restaurant_limits`, `membership.status`; FK `RESTRICT`.
- Bàn/thực đơn: `dining_tables.capacity` nullable; `menu_options.sort_order`; timestamps mutable; chưa thêm `menu_categories.sort_order`/`is_active`.
- Phiên/đơn: `sessions.opened_at`, `opened_by_type`, `opened_by_membership_id`, `closed_by_membership_id`, `close_note`, `close_source`; `updated_at`; `bill_tabs` (nhãn, số thứ tự, payment_reference, trạng thái/đóng tab theo phiên); `order_items.tab_id`; `order_item_tab_moves`; `order_items.created_at`/`updated_at`; snapshot option có `sort_order`; unique `(order_item_id, option_id)`.
- Lịch sử món: `order_item_status_history.note`, `actor_membership_id`, `actor_type`; CHECK cặp actor và lý do đã bổ sung trong migration init SQL.
- Yêu cầu/thanh toán/audit: `service_requests` có `tab_id` nullable (CALL_STAFF null, REQUEST_BILL bắt buộc), actor nhận/đóng, không có `cancelled_reason`; `payments` có `tab_id` unique, `reconciliation_note`, `confirmed_by_membership_id` (nullable với nguồn `SEPAY`), `confirmation_source`, `sepay_transaction_id`; `audit_logs` có `old_values`/`new_values` JSONB; `payment_qrs` có `tab_id`, version/active unique theo tab ở migration, `transfer_reported_at`, `transfer_code`, `bill_fingerprint`.
- Bảng SePay/ca thu ngân: `sepay_transactions` (trạng thái `WAITING_SERVICE`/`REVIEW`/`APPLIED`/`DISMISSED`, composite FK tới QR), `cashier_shifts` (snapshot doanh thu/tiền mặt, unique một ca `OPEN` mỗi quán).
- Tất cả timestamp dùng `@db.Timestamptz(3)`; ID `uuid` default `gen_random_uuid()`.
- Prisma schema: `apps/api/prisma/schema.prisma`; generator `prisma-client` xuất vào `apps/api/src/generated/prisma` (ignored), `moduleFormat = "cjs"`; cấu hình CLI ở `apps/api/prisma.config.ts`.

## 4. Constraint đã bổ sung trong SQL migration

Các constraint phần Prisma schema không biểu diễn trực tiếp đã được đưa vào migration init (2026-12-16) và các migration bổ sung, rồi apply trên Neon `seatly_db` (migration bill tabs) cùng các tài liệu triển khai trước đó:

- Partial unique: một phiên `OPEN` mỗi bàn; một `CALL_STAFF` mở mỗi phiên và một `REQUEST_BILL` mở mỗi tab; một QR còn hiệu lực mỗi tab; một Owner `ACTIVE` mỗi quán; tên bàn `ACTIVE` unique theo quán với `lower(btrim(name))`; một ca thu ngân `OPEN` mỗi quán (migration cashier shifts).
- Partial index: hàng đợi bếp `(restaurant_id, due_at, created_at) WHERE status IN ('PENDING','ACCEPTED','PREPARING')`; hàng đợi review SePay `sepay_transactions(restaurant_id, received_at DESC, id DESC) WHERE status = 'REVIEW'`.
- CHECK nền + bổ sung: settings/limits/menu/order/payment amounts; `payment_reference` regex; email lowercase; capacity dương; `from_table_id <> to_table_id` và `from_tab_id <> to_tab_id`; actor/membership pairing; lý do non-blank khi staff/kitchen reject/cancel; `reconciliation_note` non-blank khi thiếu/thừa; trạng thái phiên/tab khớp `closed_at`/`close_reason`/`close_source`/`closed_by`; VOIDED có `close_note`; history `from_status <> to_status`; QR `version >= 1`, `amount_vnd > 0`, cặp `transfer_code`/`bill_fingerprint`; `payments_confirmation_source_check`; CHECK trạng thái/số tiền `sepay_transactions`; CHECK tổng/trạng thái `cashier_shifts`; CHECK `service_requests_tab_scope_check` cho CALL_STAFF/REQUEST_BILL.
- Ghi chú nghiệp vụ: đóng tab thì đóng băng mutation của item thuộc tab, tab `CLOSED` không còn trong kitchen queue, đóng tab hủy `REQUEST_BILL` còn mở của tab; phiên chỉ đóng khi mọi tab đóng, đóng phiên hủy service request còn mở. Mỗi tab `PAYMENT_CONFIRMED` có đúng một payment; tab `ABANDONED_UNPAID`/`VOIDED` không có payment; phiên `ABANDONED_UNPAID` không có payment, phiên `PAYMENT_CONFIRMED` có thể có nhiều payment cho các tab khác nhau. Tab `SEPAY` bắt buộc payment `VIETQR`/`EXACT` và không có người xác nhận.

## 5. Chủ động defer khỏi M0

- Composite tenant FK/RLS (giữ D-025: service scoping + integration test).
- `kitchen_shifts` (khác với `cashier_shifts` đã triển khai); `menu_categories.sort_order`/`is_active`; rush workflow (`is_rushed` reason); audit mở rộng phiên/đơn/thanh toán; audit before/after đầy đủ.
- `order_batches.request_hash`; `payment_qrs.expires_at`; unique tên món/danh mục/tuỳ chọn; refresh-chain traversal/family revoke.
- `AuditEntityType.RESTAURANT`; bảng permission/device/payment gateway của schema tham chiếu.

## 6. Checklist materialize

1. [x] Chốt các mục gap và OQ-DB chặn schema (2026-12-16).
2. [x] Chốt vị trí `apps/api/prisma/schema.prisma`.
3. [x] Cài Prisma 7.10.1, viết schema và cấu hình `prisma.config.ts`.
4. [x] Chạy `prisma validate` và `prisma generate` thành công.
5. [x] Viết migration SQL đầu tiên kèm partial unique/CHECK/index bổ sung.
6. [x] Chạy migration trên database sạch `seatly_db` (Neon, branch `development`); `prisma migrate status` báo up to date.
7. [x] Viết seed 3 quán (A/C 30 bàn, B demo 10 bàn), 30 món, 27 tuỳ chọn, 4 phiên, 7 order item; `prisma db seed` chạy thành công.
8. [x] Viết integration test tenant skeleton (`tenant-isolation.e2e-spec.ts`): 4 test pass.
9. [x] Cập nhật bằng chứng và đánh dấu M0 hoàn thành trong roadmap ngày 2026-12-16.
10. [x] Áp dụng migration `20261220000000_add_payment_qr_transfer_reported_at` (cột nullable `payment_qrs.transfer_reported_at`) ngày 2026-12-20 cho M4 VietQR thủ công.
11. [x] Áp dụng migration `20261221000000_sepay_reconciliation` (SePay transaction, nguồn xác nhận/đóng phiên, mã QR `SQ`, `bill_fingerprint`, composite FK), `20261221010000_add_cashier_shifts` (ca thu ngân) và `20261221020000_add_user_avatar` (`users.avatar_url`).
12. [x] Áp dụng migration `20261227000000_add_bill_tabs` (`bill_tabs`, `order_item_tab_moves`, `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định, bỏ `sessions.payment_reference`) ngày 27/12/2026 trên Neon `seatly_db`.

Ghi chú: migration init được apply qua Neon MCP transaction, sau đó đánh dấu lịch sử bằng `prisma migrate resolve --applied 20261216000000_init`; migration bổ sung `transfer_reported_at` được apply qua `prisma migrate deploy`; các migration SePay/ca thu ngân/avatar đã được áp dụng trên dev/staging/production theo tài liệu triển khai; migration bill tabs đã áp dụng trên Neon `seatly_db` (chưa ghi nhận deploy staging/production); `prisma migrate status` xác nhận schema up to date. Cập nhật 2026-12-27: bộ e2e API chuyển sang contract tab với 72 case (71/72 lần chạy full đầu, sửa assertion schema `menu-tables` và chạy lại 9/9; tổng 72/72 case đạt qua các lần chạy) và UI Live đã kiểm chứng luồng chọn/tạo tab, cô lập món, chuyển món/cả đợt, checkout và SePay theo tab; các gap còn lại ở mục 5 và follow-up vận hành/auth/upload vẫn mở.

## 7. Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ gắn với schema](./schema-business-rules.md)
- [Câu hỏi mở nghiệp vụ](../../domain/open-questions-business.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Task database-design](../../../tasks/done/database-design/database-design.md)
