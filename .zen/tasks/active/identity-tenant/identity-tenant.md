---
id: identity-tenant
title: 'M1 — Danh tính và tenant'
status: active
created: 2026-12-16
updated: 2026-12-16
next_action: Bổ sung test chính thức cho auth/role/tenant và xác minh 403/404 chéo tenant khi có endpoint nghiệp vụ đầu tiên
blockers: []
risk: high
---

# M1 — Danh tính và tenant

## Goal

Hoàn tất M1 theo [roadmap](../../../knowledge/roadmap-implementation.md): Owner/Employee/Kitchen đăng nhập được, tenant lấy từ membership, role guard và tenant scoping hoạt động, staff shell có route guard và menu theo role; các kiểm thử bắt buộc của M1 đạt điều kiện thoát.

## Scope

In scope:

- Backend auth staff: login, logout, refresh token rotation, `GET /auth/me`; access JWT 15 phút; refresh token opaque lưu SHA-256, TTL 7 ngày.
- PrismaService với Neon adapter, cấu hình env auth và seed mật khẩu bằng `bcryptjs`.
- Membership, `RolesGuard` cố định cho `OWNER`/`EMPLOYEE`/`KITCHEN`; tenant lấy từ token/membership, không tin `restaurantId` client gửi.
- Rate limit đăng nhập 5 lần/phút theo email + IP.
- Frontend `apps/web`: nối `/login` với API thật, lưu/refresh/logout token, route guard, staff shell và menu theo role.
- Kiểm thử: đăng nhập đúng/sai, role bị chặn, truy cập chéo tenant trả 403/404.
- Cập nhật trạng thái roadmap/knowledge khi đạt gate M1.

Out of scope:

- Register, OTP, quên mật khẩu, 2FA, Google OAuth.
- Bảng Role/Permission động, cache permission/Redis.
- Quản lý tài khoản nhân viên đầy đủ (mức `P`, có thể dùng seed trước nếu gấp).
- Nghiệp vụ M2 trở đi: menu, bàn, QR, phiên, order, bếp, thanh toán, báo cáo.
- PlatformAdmin, multi-branch, subscription.

## Status

- Done: Backend auth slice đã triển khai ngày 2026-12-16: module `apps/api/src/routes/auth/` với login/refresh/logout/me, `TokenService`, `HashingService`, `PrismaService`, `AccessTokenGuard`, `RolesGuard`, `LoginRateLimitGuard`; thêm `@nestjs/jwt@11.0.2`, `bcryptjs@3.0.3`; cập nhật env config/example/local; seed hash mật khẩu thật và đã chạy lại seed trên Neon `seatly_db`; response login/refresh trả thêm `accessTokenExpiresAt`, `refreshTokenExpiresAt`.
- Done: Frontend M1 theo hướng BFF Next.js + HttpOnly cookie: thêm `@tanstack/react-query`, `QueryProvider`, `AuthProvider`, client `http` same-origin, Route Handlers `/api/auth/login|refresh-token|logout|me`, middleware điều hướng theo cookie, trang `/refresh-token` đọc cookie không đưa token lên URL, nối `/login` với API thật, staff shell/menu theo role, route guard theo role ở server, hiển thị profile thật, logout xóa cookie và cache; thêm placeholder `/manage/kitchen` cho vai trò Kitchen.
- In progress: Không.
- Pending: Test file chính thức cho auth/role/tenant, xác minh 403/404 chéo tenant ở resource đầu tiên, cập nhật trạng thái M1 khi đạt gate.
- Not run: Next.js production build chưa chạy trong phiên triển khai; dev server chỉ chạy tạm để kiểm thử UI live và đã dừng.

## Decisions

- Kế thừa cấu trúc module auth, token service, hashing service, guard/decorator và repository từ pattern nội bộ đã dùng ở scaffold; không copy RBAC động, Device, OTP/2FA/Google.
- Access token JWT 15 phút với payload `userId`, `membershipId`, `restaurantId`, `role`; chấp nhận cửa sổ stateless tối đa 15 phút khi membership bị ngưng.
- Refresh token opaque ngẫu nhiên, lưu SHA-256 trong `refresh_tokens`, TTL 7 ngày, rotation atomic bằng transaction; token cũ revoke + gán `replaced_by_token_id`.
- Token trả JSON `{ accessToken, refreshToken }`, client gửi `Authorization: Bearer`; có thêm `GET /auth/me` để khôi phục thông tin staff.
- Dùng `bcryptjs` cho M1; mật khẩu seed đọc từ `SEED_STAFF_PASSWORD` trong `.env` local (không commit).
- Tenant lấy từ membership/token; client không quyết định `restaurantId`.
- Frontend dùng BFF Next.js + HttpOnly cookie là nguồn phiên duy nhất; client không lưu token trong `localStorage`, gọi same-origin `/api/...`; refresh token được BFF xử lý, 401 chỉ retry một lần trước khi đăng xuất.
- TanStack Query dùng cho query/mutation phía client trên nền BFF; cache bị xóa khi logout hoặc phiên hết hạn.
- Refresh token rotation hiện dùng sliding 7 ngày (backend cấp `expiresAt` mới mỗi lần refresh); cookie `accessToken`/`refreshToken` dùng `HttpOnly`, `SameSite=Lax`, `Secure` ở production và hết hạn theo timestamp backend trả về.

## Risks and recovery

- Risk: Access token stateless 15 phút có thể còn hiệu lực ngắn sau khi membership bị ngưng.
  - Mitigation: Refresh flow kiểm tra lại membership/restaurant trạng thái `ACTIVE`; ghi nhận tradeoff đã chốt.
  - Recovery: Nếu cần chặn tức thì, thêm kiểm tra membership ở `AccessTokenGuard` hoặc cơ chế revoke riêng.
- Risk: Chưa có endpoint nghiệp vụ tenant-scoped để kiểm thử 403/404 chéo tenant ở M1.
  - Mitigation: Kiểm thử `/auth/me` xác nhận bỏ qua `restaurantId` client gửi; bổ sung test 403/404 khi có resource đầu tiên ở M2 hoặc khi thêm test route.
  - Recovery: Nếu cần gate M1 đầy đủ trước M2, thêm endpoint kiểm thử tối thiểu có tenant scoping.
- Risk: Frontend cần thống nhất cách lưu token và xử lý refresh trong `apps/web`.
  - Mitigation: Triển khai theo contract JSON Bearer đã chốt; thống nhất storage/refresh flow trước khi sửa UI.
  - Recovery: Có thể chuyển refresh token sang httpOnly cookie sau nhưng phải xử lý CORS/credentials/CSRF.

## Artifact index

| File                                                                            | Type      | Date       | Notes                                     |
| ------------------------------------------------------------------------------- | --------- | ---------- | ----------------------------------------- |
| [roadmap-implementation.md](../../../knowledge/roadmap-implementation.md)       | knowledge | 2026-12-16 | Roadmap M0–M5 và trạng thái milestone     |
| [reference-feature-catalog.md](../../../knowledge/reference-feature-catalog.md) | knowledge | 2026-12-16 | Danh mục tính năng M1 và mức ưu tiên      |
| [reference-frontend-pages.md](../../../knowledge/reference-frontend-pages.md)   | knowledge | 2026-12-16 | Page cần thiết và khoảng trống `apps/web` |

## Validation and proof

| Claim                         | Proof                                                              | Observed result                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend lint sạch             | `pnpm lint`                                                        | Pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                    |
| Backend typecheck sạch        | `pnpm typecheck`                                                   | Pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                    |
| Unit test hiện có pass        | `pnpm test`                                                        | 1/1 pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                |
| E2E hiện có pass              | `pnpm --filter @seatly/api test:e2e`                               | 5/5 pass, đã thêm `--experimental-vm-modules` cho Prisma 7 (2026-12-16)                                                                                                                                                                                                                                                                                                              |
| Luồng auth runtime hoạt động  | Script kiểm chứng tạm với Nest app + Neon                          | Pass: login đúng/sai, `/auth/me`, refresh rotation, chặn reuse, logout, rate limit 429, `RolesGuard` chặn role sai (2026-12-16)                                                                                                                                                                                                                                                      |
| Seed dùng mật khẩu hash thật  | `pnpm --filter @seatly/api exec prisma db seed`                    | Seed thành công; `SEED_STAFF_PASSWORD` lấy từ `.env` local (2026-12-16)                                                                                                                                                                                                                                                                                                              |
| BFF Next.js hoạt động runtime | Script kiểm chứng tạm gọi Route Handlers + middleware với Nest app | Pass: login set cookie HttpOnly, `/api/auth/me`, refresh rotation + set cookie mới, chặn reuse token cũ, refresh fallback khi thiếu access, logout xóa cookie + revoke, middleware redirect đúng (2026-12-16)                                                                                                                                                                        |
| UI live hoạt động             | Chrome DevTools MCP với Next dev + Nest API tạm                    | Pass: `/manage/tables` chưa đăng nhập redirect `/login`; Owner login vào đúng trang, cookie HttpOnly không lộ qua `document.cookie`; logout xóa phiên và `/api/auth/me` trả 401; Kitchen login vào `/manage/kitchen`, menu chỉ có Bếp, truy cập `/manage/accounts` bị redirect; Employee menu ẩn Tài khoản, truy cập `/manage/accounts` bị redirect `/manage/dashboard` (2026-12-16) |

- Not run / unknown: Next.js production build; test file chính thức cho auth; test 403/404 chéo tenant cấp resource.

## Links

- Knowledge: [Roadmap](../../../knowledge/roadmap-implementation.md), [Feature catalog](../../../knowledge/reference-feature-catalog.md), [Frontend pages](../../../knowledge/reference-frontend-pages.md)
- Research: không
- Shared: không

## Status history

| Date       | From | To     | Reason                                                                                              |
| ---------- | ---- | ------ | --------------------------------------------------------------------------------------------------- |
| 2026-12-16 | —    | active | Tạo task trước khi triển khai frontend M1; backend auth slice đã hoàn tất và được kiểm chứng cục bộ |

## Result

Chưa hoàn thành M1. Backend auth slice và frontend BFF + HttpOnly cookie đã có, được kiểm chứng cục bộ bằng lint/typecheck/unit/e2e, script runtime và UI live qua Chrome DevTools cho Owner/Kitchen/Employee; còn test chính thức cho auth/role/tenant, xác minh 403/404 chéo tenant ở resource đầu tiên và Next production build trước khi đạt gate M1.

## Close checklist

- [ ] Goal and outcome are recorded.
- [ ] Material claims are classified.
- [ ] Completion proof is claim-matched and linked, or `not run` is stated explicitly.
- [ ] Missing capabilities and unknowns are recorded.
- [ ] Delivery status is recorded (pull request, merge, deployment, or equivalent).
- [ ] Open issues and residual risks are listed.
- [ ] A handoff exists if another person or session will continue.
- [ ] Related knowledge, research, and shared resources are linked.
- [ ] The task is moved to the correct status folder.
- [ ] `TASKS.md` is updated.
