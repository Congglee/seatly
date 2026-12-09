---
title: Câu hỏi mở và khoảng trống của schema
type: knowledge
status: active
updated: 2026-12-08
---

# Câu hỏi mở và khoảng trống của schema

> TL;DR: Sáu `OQ-DB` còn mở, cộng một số cột/ràng buộc mà DBML chưa có nhưng quy tắc nghiệp vụ đã yêu cầu. Đây là danh sách phải xử lý trước khi materialize Prisma; không mục nào được tự quyết trong code.

Danh sách này là đầu vào cho lần điều chỉnh tiếp theo, không phải danh sách bất biến. Khi có yêu cầu mới hoặc bối cảnh thay đổi, thêm mục vào đây và ghi quyết định tương ứng; schema là baseline sống, không phải hợp đồng bất biến.

## 1. OQ-DB còn mở

| ID         | Câu hỏi                                          | Ảnh hưởng schema                                    | Hướng xử lý                                              |
| ---------- | ------------------------------------------------ | --------------------------------------------------- | -------------------------------------------------------- |
| `OQ-DB-07` | Ai được suspend quán khi không có PlatformAdmin? | `restaurants.status`; audit                         | Chốt quyền Owner hay chỉ thao tác dữ liệu; ghi audit     |
| `OQ-DB-08` | TTL và rotation của refresh token?               | `refresh_tokens.expires_at`, `revoked_at`           | Chốt TTL, có rotation hay không, có lưu token cũ         |
| `OQ-DB-09` | Format memo ngân hàng/VietQR?                    | `sessions.payment_reference`, `payment_qrs.payload` | Chốt độ dài, ký tự, tiền tố; kiểm tra với ngân hàng      |
| `OQ-DB-11` | Ca làm việc của Kitchen?                         | Chưa có bảng ca                                     | Ngoài baseline; nếu cần, thêm bảng `kitchen_shifts` sau  |
| `OQ-DB-13` | Danh mục lý do huỷ/từ chối?                      | `order_item_status_history.note`                    | Chốt enum lý do hay free text; ảnh hưởng báo cáo hao hụt |
| `OQ-DB-14` | Phân biệt `VOIDED` và `ABANDONED_UNPAID`?        | `sessions.close_reason`                             | Chốt điều kiện dùng từng giá trị; ảnh hưởng báo cáo      |

Các `OQ-DB` đã đóng trong quá trình thiết kế: `OQ-DB-05`, `OQ-DB-06`, `OQ-DB-12`. `OQ-DB-01` deferred; `OQ-DB-03` chốt tiền `integer`; `OQ-DB-04` đã chọn index.

## 2. OQ nghiệp vụ liên quan trực tiếp

| ID      | Câu hỏi                                             | Trạng thái schema                                                                    |
| ------- | --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `OQ-10` | Chống gửi trùng đơn khi bấm hai lần hoặc retry mạng | Có `order_batches.idempotency_key`, chưa unique theo phiên                           |
| `OQ-11` | Bill đổi sau khi hiện QR thì sinh lại QR thế nào    | Có `payment_qrs.version` và `invalidated_at`; chưa có unique version/QR còn hiệu lực |
| `OQ-14` | Khoản khách bỏ về có cần công nợ riêng              | Có `ABANDONED_UNPAID`; chưa có workflow công nợ                                      |
| `OQ-02` | QR tĩnh bị quét từ xa                               | Đã chấp nhận rủi ro; chưa có token thiết bị                                          |
| `OQ-07` | Lưu trữ, sao lưu, xoá dài hạn                       | Chưa có retention job; dữ liệu giữ toàn bộ                                           |
| `OQ-09` | Ngưỡng 20 món/15 phút/buffer 5/capacity 2           | Có default; cần kiểm chứng khi demo                                                  |

## 3. Khoảng trống của DBML

Các mục dưới đây là **cột hoặc ràng buộc cần bổ sung**, không phải quyết định đã có:

| #   | Khoảng trống                                        | Nguồn yêu cầu             | Đề xuất                                                                          |
| --- | --------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------- |
| 1   | `users.password_hash`                               | Auth cơ bản               | Thêm `password_hash` hoặc chốt dùng identity provider ngoài                      |
| 2   | `sessions.opened_at`/`created_at`                   | BR-007 (thời lượng phiên) | Thêm `opened_at timestamptz NOT NULL`                                            |
| 3   | `sessions.opened_by_membership_id`                  | Audit ai mở               | Thêm FK nullable tới `memberships.id`; NULL = khách                              |
| 4   | `sessions.opened_by_type` values                    | BR-002                    | Chốt enum/check `GUEST`/`MEMBER` hoặc `GUEST`/`OWNER`/`EMPLOYEE`                 |
| 5   | `order_items.created_at`                            | Index hàng đợi rev2       | Thêm `created_at timestamptz NOT NULL` hoặc chốt dùng `order_batches.created_at` |
| 6   | `order_item_status_history.note`                    | BR-024, BR-025, BR-066    | Thêm `note varchar(200)` hoặc `reason_code`                                      |
| 7   | `order_item_status_history.actor_membership_id`     | Audit ai chuyển           | Thêm FK nullable tới `memberships.id`                                            |
| 8   | `order_item_status_history.actor_type` values       | BR-025                    | Chốt enum/check                                                                  |
| 9   | `payments.underpaid_reason`/`overpaid_reason`       | BR-069                    | Thêm cột text hoặc bảng lý do                                                    |
| 10  | `payments.confirmed_by_membership_id`               | Audit ai xác nhận         | Thêm FK tới `memberships.id`                                                     |
| 11  | `audit_logs.old_values`/`new_values`                | BR-082                    | Thêm JSONB hoặc bảng `audit_log_changes`                                         |
| 12  | `audit_logs` phạm vi phiên/đơn/thanh toán           | BR-082 mở rộng            | Mở rộng enum hoặc dùng bảng lịch sử riêng                                        |
| 13  | `menu_options.sort_order`                           | Brief rev2                | Thêm `sort_order integer NOT NULL DEFAULT 0`                                     |
| 14  | `order_item_options.sort_order`                     | Brief rev2                | Thêm `sort_order integer NOT NULL DEFAULT 0`                                     |
| 15  | `order_batches(session_id, idempotency_key)` unique | OQ-10                     | Thêm unique index                                                                |
| 16  | `payment_qrs(session_id, version)` unique           | OQ-11                     | Thêm unique index + partial unique QR còn hiệu lực                               |
| 17  | `restaurant_settings` default/check                 | BR-040, BR-042, BR-046    | Thêm default và check                                                            |
| 18  | `restaurant_limits` default/check                   | BR-084                    | Thêm default 30/60/8 và check > 0                                                |
| 19  | `memberships` một Owner/quán                        | D-001                     | Cân nhắc partial unique `(restaurant_id) WHERE role='OWNER' AND status='ACTIVE'` |
| 20  | `menu_categories` sort/active                       | UI quản lý                | Thêm `sort_order`, `is_active` nếu cần                                           |
| 21  | `session_table_moves.moved_by_membership_id`        | Audit chuyển bàn          | Thêm FK tới `memberships.id`                                                     |
| 22  | `service_requests` người nhận/đóng, lý do huỷ       | BR-058                    | Thêm FK/text tương ứng                                                           |
| 23  | Timestamp nhất quán                                 | `data-constraints.md`     | Bổ sung `created_at`/`updated_at` cho bảng còn thiếu                             |
| 24  | `payments.reconciliation` consistency               | BR-069                    | Enforce ở service hoặc trigger                                                   |

## 4. Rủi ro đã biết

- **Tenant chéo FK:** tất cả FK là đơn cột; service phải kiểm tra cùng `restaurant_id`. Composite FK là hardening, chưa dùng (D-025).
- **Phiên dùng chung:** mọi thiết bị có QR đều thao tác được trong phiên; không có token thiết bị (D-024). Đây là rủi ro đã chấp nhận.
- **QR tĩnh:** có thể bị quét từ xa (`OQ-02`); chưa có cơ chế chống lạm dụng.
- **Audit thiếu before/after:** BR-082 chưa được đáp ứng đầy đủ.
- **Không có webhook/hoàn tiền:** VietQR cần nhân viên đối chiếu; sai số xử lý ngoài hệ thống (D-020, D-021).
- **Scale:** thiết kế cho ~100 quán, 30 bàn/quán, ~100 phiên/ngày/quán; chưa partition. Với quy mô này, index theo `restaurant_id` là đủ.
- **Chưa validate:** chưa có `prisma/schema.prisma`, chưa chạy `prisma validate`, migration hay seed.

## 5. Checklist materialize

Chưa mục nào được chạy. Thứ tự đề xuất:

1. Chốt các mục ở phần 3, đặc biệt auth, timestamp, lý do từ chối/huỷ, audit before/after.
2. Chốt vị trí schema: `apps/api/prisma/schema.prisma` sau khi scaffold, hoặc `prisma/schema.prisma` tạm.
3. Xin phép cài Prisma; viết schema đầy đủ từ DBML + các bổ sung đã chốt.
4. Chạy `prisma validate`.
5. Viết migration; chưa chạy migration nếu chưa được duyệt.
6. Viết seed cho hồ sơ B: 2–3 quán, 30 bàn/quán, món + tuỳ chọn, phiên, đơn, thanh toán mẫu.
7. Viết integration test cho tenant, partial unique, state machine và idempotency.
8. Cập nhật task `database-design` và ghi bằng chứng chạy thật.

## 6. Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Khóa và index](./schema-keys-indexes.md)
- [Check và unique](./schema-constraints.md)
- [Quy tắc nghiệp vụ gắn với schema](./schema-business-rules.md)
- [Câu hỏi mở nghiệp vụ](../../domain/open-questions-business.md)
- [Ràng buộc dữ liệu](../../domain/data-constraints.md)
- [Task database-design](../../../tasks/done/database-design/database-design.md)
