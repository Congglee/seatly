---
title: Data design constraints
type: knowledge
status: active
updated: 2026-12-02
---

# Ràng buộc thiết kế dữ liệu

> TL;DR: Các thông số đã chốt cho thiết kế schema: quy mô khoảng 100 quán, giữ toàn bộ dữ liệu trong đồ án, PII tối thiểu, PostgreSQL + Prisma.

## Context

Tài liệu này ghi lại các thông số đầu vào cho thiết kế cơ sở dữ liệu, để schema và index không phải đoán. Đây là ràng buộc thiết kế, không phải quy tắc nghiệp vụ.

## Quy mô

- Thiết kế cho khoảng 100 quán; kiểm thử với 3 quán.
- Mỗi quán: 15–30 bàn, khoảng 100 phiên/ngày, đỉnh 100 khách + 10 nhân viên đồng thời.
- Không cần partition theo quán ở quy mô này; index dẫn đầu bằng `restaurantId` cho truy vấn tenant.
- Dữ liệu demo: 2–3 quán, 30 bàn mỗi quán, seed đủ món, tuỳ chọn, phiên và đơn.

## Lưu trữ

- Giữ toàn bộ dữ liệu giao dịch và audit trong phạm vi đồ án.
- Không xây job xoá hoặc archival trong phiên bản này; chính sách dài hạn ghi thành hướng phát triển.
- Mọi bảng nghiệp vụ có `createdAt`; bảng trạng thái có timestamp của từng lần chuyển.

## Dữ liệu cá nhân

- Tên hiển thị khách: tuỳ chọn ở cấp phiên; có thể bỏ trống.
- Nhân viên: tên, email, mật khẩu hash; không số điện thoại, không CMND.
- Quán: tên, địa chỉ, số điện thoại, cấu hình nhận tiền.
- Không lưu dữ liệu thẻ, CVV, CMND, vị trí, hoặc hồ sơ khách hàng.
- Không có yêu cầu xoá hoặc ẩn danh trong đồ án; không đưa dữ liệu thật vào repo public.

## Kỹ thuật

- PostgreSQL (Neon), Prisma ORM.
- UUID cho khóa chính.
- Tiền VND: chốt kiểu trong thiết kế schema; ưu tiên số nguyên đồng hoặc `Decimal(12,2)`.
- Múi giờ báo cáo: Asia/Ho_Chi_Minh.
- Không xoá cứng món và bàn; dùng trạng thái ngưng hoặc ẩn.
- Tenant lấy từ membership, không tin `restaurantId` do client gửi.

## Điểm thiết kế mở

- OQ-10: idempotency key cho gửi đơn.
- OQ-11: sinh lại QR khi bill đổi.
- Chọn kiểu tiền và chiến lược index cho hàng đợi bếp và báo cáo.

## Related

- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Câu hỏi mở](./open-questions-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
