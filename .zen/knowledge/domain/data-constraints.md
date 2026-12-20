---
title: Data design constraints
type: knowledge
status: active
updated: 2026-12-20
---

# Ràng buộc thiết kế dữ liệu

> TL;DR: Các thông số đã chốt cho thiết kế schema: quy mô khoảng 100 quán, giữ toàn bộ dữ liệu trong phạm vi dự án, PII tối thiểu, PostgreSQL + Prisma.

## Context

Tài liệu này ghi lại các thông số đầu vào cho thiết kế cơ sở dữ liệu, để schema và index không phải đoán. Đây là ràng buộc thiết kế, không phải quy tắc nghiệp vụ.

## Quy mô

- Thiết kế cho khoảng 100 quán; kiểm thử với 3 quán.
- Mỗi quán: 15–30 bàn, khoảng 100 phiên/ngày, đỉnh 100 khách + 10 nhân viên đồng thời.
- Không cần partition theo quán ở quy mô này; index dẫn đầu bằng `restaurantId` cho truy vấn tenant.
- Dữ liệu demo: 2–3 quán, 30 bàn mỗi quán, seed đủ món, tuỳ chọn, phiên và đơn.

## Lưu trữ

- Giữ toàn bộ dữ liệu giao dịch và audit trong phạm vi dự án.
- Không xây job xoá hoặc archival trong phiên bản này; chính sách dài hạn ghi thành hướng phát triển.
- Mọi bảng nghiệp vụ có `createdAt`; bảng trạng thái có timestamp của từng lần chuyển.

## Dữ liệu cá nhân

- Tên hiển thị khách: tuỳ chọn ở cấp phiên; có thể bỏ trống.
- Nhân viên: tên, email, mật khẩu hash; không số điện thoại, không CMND.
- Quán: tên, địa chỉ, số điện thoại, cấu hình nhận tiền.
- Không lưu dữ liệu thẻ, CVV, CMND, vị trí, hoặc hồ sơ khách hàng.
- Không có yêu cầu xoá hoặc ẩn danh trong phạm vi dự án; không đưa dữ liệu thật vào repo public.

## Kỹ thuật

- PostgreSQL (Neon), Prisma ORM 7.10.1; schema tại `apps/api/prisma/schema.prisma`.
- UUID cho khóa chính, default `gen_random_uuid()`.
- Tiền VND: `integer` đồng; timestamp dùng `timestamptz(3)`.
- Múi giờ báo cáo: Asia/Ho_Chi_Minh.
- Không xoá cứng món và bàn; dùng trạng thái ngưng hoặc ẩn.
- Tenant lấy từ membership, không tin `restaurantId` do client gửi.

## Quyết định thiết kế đã chốt

- Tuỳ chọn món: danh sách phẳng theo món, chọn nhiều, không nhóm, không min/max.
- Khách: phiên dùng chung, không token thiết bị; mọi thiết bị có QR thao tác được trong phiên.
- Cô lập tenant: service scoping + integration test ở v1; composite FK là hardening.
- Món có `image_url`; từ PR #24 ảnh có thể upload qua UploadThing (`POST /uploads/images`) hoặc nhập URL, DB vẫn chỉ lưu URL; trạng thái `ACTIVE`, `SOLD_OUT`, `HIDDEN`; quota tính `ACTIVE + SOLD_OUT`.
- Employee được tạo đơn thay khách; batch ghi `created_by_membership_id`.
- Tiền `integer` VND; `session_warning_minutes` mặc định 90; `payment_reference` format `^SL[0-9A-F]{12}$`.
- Xác thực: access 15 phút, refresh 7 ngày; rotation trong bảng refresh token theo D-032.

## Điểm thiết kế đã chốt (2026-12-16)

- OQ-10 → D-034: unique `order_batches(session_id, idempotency_key)`; retry trả batch cũ; chưa thêm `request_hash`.
- OQ-11 → D-035: unique `payment_qrs(session_id, version)` và partial unique một QR còn hiệu lực mỗi phiên.
- OQ-DB-09: format memo ngân hàng `^SL[0-9A-F]{12}$` (quyết định M0 2026-12-16).
- Thanh toán: một `reconciliation_note` bắt buộc khi thiếu/thừa (D-029); đóng phiên lưu actor/lý do (D-031).
- Bàn: `capacity` nullable và tên bàn active unique theo quán (D-030).
- Yêu cầu dịch vụ: không có ghi chú huỷ tự do (D-033).

## Related

- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Câu hỏi mở](./open-questions-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
