---
title: Ghi chú follow-up từ review xác thực
type: task
status: active
updated: 2026-12-20
---

# Ghi chú follow-up từ review xác thực

> TL;DR: Hai finding `high` về refresh phiên đã được xử lý và kiểm chứng. Ba finding `medium` được ghi nhận là follow-up, chấp nhận tạm thời cho demo/MVP nhưng cần xử lý trước production hoặc khi có nhiều người dùng thật.

## Findings `medium` chưa xử lý

- **Logout chưa xác nhận revoke:** `apps/web/src/app/api/auth/logout/route.ts` luôn trả `200` và xóa cookie cục bộ dù backend lỗi hoặc chưa thu hồi refresh token; token trong DB có thể còn hiệu lực tối đa 7 ngày nếu bị lộ. Ưu tiên follow-up nhỏ trước production.
- **Rate limit đăng nhập chưa nhận đúng IP client qua BFF:** `apps/web/src/app/api/auth/login/route.ts` không chuyển tiếp IP client nên `apps/api/src/shared/guards/login-rate-limit.guard.ts` dùng IP của BFF + email; nhiều thiết bị cùng email dùng chung 5 lần/phút và có thể khóa đăng nhập tạm thời. Cùng gốc rễ có thể ảnh hưởng `ThrottlerBehindProxyGuard`. Cần chốt cách chuyển tiếp IP tin cậy trước production, không tin trực tiếp header từ client.
- **`LoginRateLimitGuard` giữ bucket hết hạn không giới hạn:** `Map` tăng dần theo cặp email/IP khi API chạy lâu hoặc bị spam email ngẫu nhiên. Nên thêm TTL/bounded cache hoặc cơ chế dọn bucket sớm.

## Quyết định tạm thời

Chấp nhận các rủi ro `medium` này cho demo/MVP để không kéo dài review PR; ghi nhận là follow-up bắt buộc trước production. Finding IP/rate limit cần được ưu tiên trước khi có nhiều người dùng thật; hai finding còn lại xử lý trong các follow-up nhỏ.

Cập nhật 2026-12-20: rà soát code xác nhận cả ba finding vẫn còn mở (logout route vẫn trả `200` sau khi cố gắng revoke và bỏ qua lỗi; BFF login/forward chưa forward IP client tin cậy; `LoginRateLimitGuard` vẫn dùng `Map` không dọn bucket). Chưa có test hồi quy riêng cho các mục này.

## Liên kết

- Task entry: [identity-tenant.md](identity-tenant.md)
