---
title: Câu hỏi mở và khoảng trống của schema
type: knowledge
status: active
updated: 2026-12-20
---

# Câu hỏi mở và khoảng trống của schema

> TL;DR: Gate M0 đã đạt ngày 2026-12-16: các quyết định schema đã chốt, `apps/api/prisma/schema.prisma` hợp lệ, migration đã apply trên Neon database `seatly_db` (branch `development`), seed chạy thành công và integration test tenant skeleton pass. Cập nhật 2026-12-20: M1–M4 đã hoàn tất, migration `20261220000000_add_payment_qr_transfer_reported_at` đã apply; M5 đã xong e2e demo/reset/benchmark và còn 2 đầu việc tài liệu/đóng gói.

Tài liệu này ban đầu là danh sách gap trước materialize. Sau khi chốt ngày 2026-12-16, nó ghi lại các quyết định đã xử lý, phần còn nợ và các mục chủ động defer. Prisma schema và migration đã áp dụng là nguồn cấu trúc hiện tại; tài liệu này là bản giải thích kèm.

## 1. OQ-DB đã xử lý

| ID         | Quyết định                                                                                                                                                              | Tham chiếu               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `OQ-DB-07` | MVP không mở API/UI suspend quán; giữ enum `ACTIVE`/`SUSPENDED`, chỉ đặt qua seed/script vận hành; không cấp quyền này cho Owner                                        | Quyết định M0 2026-12-16 |
| `OQ-DB-08` | Access token 15 phút; refresh token 7 ngày; rotation mỗi lần refresh, token cũ bị `revoked_at`; `refresh_tokens` có `created_at` và `replaced_by_token_id` unique       | D-032                    |
| `OQ-DB-09` | `sessions.payment_reference` format `^SL[0-9A-F]{12}$`, dài 14 ký tự, sinh một lần khi mở phiên; CHECK trong migration                                                  | Quyết định M0 2026-12-16 |
| `OQ-DB-11` | Defer `kitchen_shifts` khỏi baseline 21 bảng và MVP                                                                                                                     | Quyết định M0 2026-12-16 |
| `OQ-DB-13` | Lý do từ chối/huỷ là free text `order_item_status_history.note varchar(200)`; không tạo enum lý do; bắt buộc non-blank với Kitchen/Employee                             | D-031                    |
| `OQ-DB-14` | `ABANDONED_UNPAID` = khách bỏ về không thanh toán, bill ghi đủ, không tạo `payments`; `VOIDED` = nhân viên huỷ phiên lỗi, có `close_note`, không tính doanh thu/công nợ | D-031                    |

## 2. OQ nghiệp vụ liên quan

| ID      | Trạng thái hiện tại                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `OQ-10` | Đã chốt D-034: unique `order_batches(session_id, idempotency_key)`; retry cùng key trả batch cũ; chưa thêm `request_hash` ở M0              |
| `OQ-11` | Đã chốt D-035: unique `payment_qrs(session_id, version)` và partial unique một QR còn hiệu lực; sinh lại QR vô hiệu QR cũ trong transaction |
| `OQ-14` | Dùng `ABANDONED_UNPAID`; báo cáo tách khoản này; chưa có workflow công nợ/đòi nợ                                                            |
| `OQ-02` | Chấp nhận rủi ro QR tĩnh bị quét từ xa; hướng phát triển ghi ở `open-questions-business.md`                                                 |
| `OQ-07` | Chưa có retention/backup job; dữ liệu demo giữ toàn bộ                                                                                      |
| `OQ-09` | Ngưỡng 20 món/15 phút/buffer 5/capacity 2 giữ default; kiểm chứng khi demo                                                                  |

## 3. Bổ sung đã đưa vào schema Prisma

- Auth/tenant: `users.password_hash`; timestamps `created_at`/`updated_at`; `refresh_tokens.created_at` + `replaced_by_token_id`; defaults cho `restaurant_settings`, `restaurant_limits`, `membership.status`; FK `RESTRICT`.
- Bàn/thực đơn: `dining_tables.capacity` nullable; `menu_options.sort_order`; timestamps mutable; chưa thêm `menu_categories.sort_order`/`is_active`.
- Phiên/đơn: `sessions.opened_at`, `opened_by_type`, `opened_by_membership_id`, `closed_by_membership_id`, `close_note`; `updated_at`; `order_items.created_at`/`updated_at`; snapshot option có `sort_order`; unique `(order_item_id, option_id)`.
- Lịch sử món: `order_item_status_history.note`, `actor_membership_id`, `actor_type`; CHECK cặp actor và lý do đã bổ sung trong migration init SQL.
- Yêu cầu/thanh toán/audit: `service_requests` có actor nhận/đóng, không có `cancelled_reason`; `payments` có `reconciliation_note`, `confirmed_by_membership_id`; `audit_logs` có `old_values`/`new_values` JSONB; `payment_qrs` có version/active unique ở migration và `transfer_reported_at` nullable (migration 2026-12-20).
- Tất cả timestamp dùng `@db.Timestamptz(3)`; ID `uuid` default `gen_random_uuid()`.
- Prisma schema: `apps/api/prisma/schema.prisma`; generator `prisma-client` xuất vào `apps/api/src/generated/prisma` (ignored), `moduleFormat = "cjs"`; cấu hình CLI ở `apps/api/prisma.config.ts`.

## 4. Constraint đã bổ sung trong SQL migration

Các constraint phần Prisma schema không biểu diễn trực tiếp đã được đưa vào migration init (2026-12-16) và apply trên Neon `seatly_db`:

- Partial unique: một phiên `OPEN` mỗi bàn; một yêu cầu mở mỗi loại; một QR còn hiệu lực mỗi phiên; một Owner `ACTIVE` mỗi quán; tên bàn `ACTIVE` unique theo quán với `lower(btrim(name))`.
- Partial index hàng đợi bếp `(restaurant_id, due_at, created_at) WHERE status IN ('PENDING','ACCEPTED','PREPARING')`.
- CHECK: settings/limits/menu/order/payment amounts; `payment_reference` regex; email lowercase; capacity dương; `from_table_id <> to_table_id`; actor/membership pairing; lý do non-blank khi staff/kitchen reject/cancel; `reconciliation_note` non-blank khi thiếu/thừa; trạng thái phiên khớp `closed_at`/`close_reason`; VOIDED có `close_note`; history `from_status <> to_status`; QR `version >= 1`, `amount_vnd > 0`.
- Ghi chú nghiệp vụ: khi đóng phiên, đóng băng mutation của item, loại phiên `CLOSED` khỏi kitchen queue, tự đóng service request còn mở; `PAYMENT_CONFIRMED` có đúng một payment, `ABANDONED_UNPAID`/`VOIDED` không có payment.

## 5. Chủ động defer khỏi M0

- Composite tenant FK/RLS (giữ D-025: service scoping + integration test).
- `kitchen_shifts`; `menu_categories.sort_order`/`is_active`; rush workflow (`is_rushed` reason); audit mở rộng phiên/đơn/thanh toán; audit before/after đầy đủ.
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

Ghi chú: migration init được apply qua Neon MCP transaction, sau đó đánh dấu lịch sử bằng `prisma migrate resolve --applied 20261216000000_init`; migration bổ sung `transfer_reported_at` được apply qua `prisma migrate deploy`; `prisma migrate status` xác nhận schema up to date. Cập nhật 2026-12-20: M1–M4 đã hoàn tất và M5 đã xong e2e demo + `db:reset-demo` + benchmark; các gap còn lại ở mục 5 và follow-up vận hành/auth/upload vẫn mở.

## 7. Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ gắn với schema](./schema-business-rules.md)
- [Câu hỏi mở nghiệp vụ](../../domain/open-questions-business.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Task database-design](../../../tasks/done/database-design/database-design.md)
