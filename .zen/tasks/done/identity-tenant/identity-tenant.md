---
id: identity-tenant
title: 'M1 — Danh tính và tenant'
status: done
created: 2026-12-16
updated: 2026-12-20
blockers: []
risk: high
---

# M1 — Danh tính và tenant

> **Ghi chú phạm vi:** Xác minh `403/404` chéo tenant trên resource nghiệp vụ đầu tiên thuộc M2 — Thực đơn, bàn, QR khi endpoint đầu tiên xuất hiện; M1 đã ghi nhận và không chặn gate.
>
> **Ghi chú follow-up từ review PR:** Các finding `medium` chưa xử lý và quyết định tạm thời được ghi tại [report-auth-review-followups-2026-12-16.md](report-auth-review-followups-2026-12-16.md).

## Goal

Hoàn tất M1 theo [roadmap](../../../knowledge/product/roadmap-implementation.md): Owner/Employee/Kitchen đăng nhập được, tenant lấy từ membership, role guard và tenant scoping hoạt động, staff shell có route guard và menu theo role; các kiểm thử bắt buộc của M1 đạt điều kiện thoát.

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
- Done: Xử lý hai finding `high` của review PR về refresh phiên: phân biệt xung đột rotation (`409`) với token hết hạn/không hợp lệ (`401`), BFF không xóa cookie khi conflict, giữ cookie mới khi `/api/auth/me` lỗi sau rotation, tuần tự hóa refresh giữa các tab/đường gọi `/api/auth/me` bằng Web Locks; trang `/refresh-token` hiển thị lỗi và cho phép thử lại/đăng nhập lại thay vì lặp chuyển hướng khi lỗi tạm thời.
- Done: Tài liệu hóa cơ chế xác thực end-to-end và các khoảng trống danh tính/tenant tại [architecture-authentication.md](../../../knowledge/architecture/architecture-authentication.md); cập nhật liên kết trong task và schema/frontend pages liên quan.
- Done: Bổ sung test HTTP e2e chính thức cho auth/role/tenant tại `apps/api/test/auth.e2e-spec.ts`: đăng nhập đúng/sai, profile tenant bỏ qua `restaurantId` client gửi, membership/quán không `ACTIVE`, refresh rotation/reuse `409`/token không hợp lệ `401`, refresh đồng thời một winner, logout revoke, `RolesGuard` qua HTTP bằng controller test-only và rate limit login `429`; fixture/token test được dọn sau khi chạy.
- In progress: Không.
- Pending: Không trong phạm vi M1; xác minh `403/404` chéo tenant trên resource nghiệp vụ đầu tiên thuộc M2 khi endpoint đầu tiên xuất hiện.
- Not run: xác minh `403/404` chéo tenant ở resource nghiệp vụ đầu tiên (thuộc M2 — Thực đơn, bàn, QR). Next.js production build đã pass ngày 2026-12-16.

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
- Token đã rotate nhưng còn hạn trả `409 Error.RefreshTokenConflict`; token không tồn tại, hết hạn hoặc bị revoke do logout vẫn trả `401`; BFF giữ nguyên cookie khi gặp conflict để phản hồi cũ không xóa cookie mới.
- Client dùng Web Locks `seatly-auth-refresh` để tuần tự hóa refresh giữa các tab và `/api/auth/me`; lỗi mạng, `5xx` hoặc conflict hiển thị trạng thái lỗi có `Thử lại`/`Đăng nhập lại`, chỉ `401/403` mới chuyển về `/login`.
- Xác minh `403/404` chéo tenant trên resource nghiệp vụ đầu tiên thuộc phase M2 — Thực đơn, bàn, QR; M1 chỉ kiểm chứng tenant ở auth (`/auth/me` từ membership, bỏ qua `restaurantId` client gửi) và SQL tenant skeleton.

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

| File                                                                                             | Type      | Date       | Notes                                                                       |
| ------------------------------------------------------------------------------------------------ | --------- | ---------- | --------------------------------------------------------------------------- |
| [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)                | knowledge | 2026-12-16 | Roadmap M0–M5 và trạng thái milestone                                       |
| [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md)          | knowledge | 2026-12-16 | Danh mục tính năng M1 và mức ưu tiên                                        |
| [reference-frontend-pages.md](../../../knowledge/product/reference-frontend-pages.md)            | knowledge | 2026-12-16 | Page cần thiết và khoảng trống `apps/web`                                   |
| [architecture-authentication.md](../../../knowledge/architecture/architecture-authentication.md) | knowledge | 2026-12-16 | Cơ chế xác thực end-to-end, tenant/role boundaries và khoảng trống hiện tại |
| [report-auth-review-followups-2026-12-16.md](report-auth-review-followups-2026-12-16.md)         | task      | 2026-12-16 | Ghi chú follow-up các finding `medium` từ review                            |

## Validation and proof

| Claim                         | Proof                                                                       | Observed result                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend lint sạch             | `pnpm lint`                                                                 | Pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                    |
| Backend typecheck sạch        | `pnpm typecheck`                                                            | Pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                    |
| Unit test hiện có pass        | `pnpm test`                                                                 | 1/1 pass (2026-12-16)                                                                                                                                                                                                                                                                                                                                                                |
| E2E toàn bộ pass              | `pnpm --filter @seatly/api test:e2e`                                        | 13/13 pass (3 suite: health, tenant isolation, auth/role HTTP), đã thêm `--experimental-vm-modules` cho Prisma 7 (2026-12-16)                                                                                                                                                                                                                                                        |
| Auth/role HTTP e2e chính thức | `pnpm --filter @seatly/api test:e2e --runTestsByPath test/auth.e2e-spec.ts` | 8/8 pass: login đúng/sai, `/auth/me` theo membership và bỏ qua `restaurantId` client gửi, membership/quán không `ACTIVE`, refresh rotation/reuse `409`/invalid `401`, concurrent refresh một winner, logout revoke, role guard qua HTTP, rate limit `429`; fixture dọn sạch sau chạy (2026-12-16)                                                                                    |
| Luồng auth runtime hoạt động  | Script kiểm chứng tạm với Nest app + Neon                                   | Pass: login đúng/sai, `/auth/me`, refresh rotation, chặn reuse, logout, rate limit 429, `RolesGuard` chặn role sai (2026-12-16)                                                                                                                                                                                                                                                      |
| Seed dùng mật khẩu hash thật  | `pnpm --filter @seatly/api exec prisma db seed`                             | Seed thành công; `SEED_STAFF_PASSWORD` lấy từ `.env` local (2026-12-16)                                                                                                                                                                                                                                                                                                              |
| BFF Next.js hoạt động runtime | Script kiểm chứng tạm gọi Route Handlers + middleware với Nest app          | Pass: login set cookie HttpOnly, `/api/auth/me`, refresh rotation + set cookie mới, chặn reuse token cũ, refresh fallback khi thiếu access, logout xóa cookie + revoke, middleware redirect đúng (2026-12-16)                                                                                                                                                                        |
| UI live hoạt động             | Chrome DevTools MCP với Next dev + Nest API tạm                             | Pass: `/manage/tables` chưa đăng nhập redirect `/login`; Owner login vào đúng trang, cookie HttpOnly không lộ qua `document.cookie`; logout xóa phiên và `/api/auth/me` trả 401; Kitchen login vào `/manage/kitchen`, menu chỉ có Bếp, truy cập `/manage/accounts` bị redirect; Employee menu ẩn Tài khoản, truy cập `/manage/accounts` bị redirect `/manage/dashboard` (2026-12-16) |
| Fix refresh concurrency       | Script kiểm chứng tạm với BFF + Nest + Neon                                 | Pass: hai refresh đồng thời trả một `200` + một `409`; phản hồi `409` không có `Set-Cookie` xóa cookie; cookie của request thắng vẫn gọi `/api/auth/me` được; token cũ replay trả `409`; token không hợp lệ trả `401` và xóa cookie; `/api/auth/me` refresh đồng thời cũng giữ cookie winner (2026-12-16)                                                                            |
| Fix refresh error UI          | Chrome DevTools page cô lập với fetch refresh mock `503/409/401`            | Pass: lỗi `503/409` ở lại `/refresh-token`, hiển thị lỗi + `Thử lại`/`Đăng nhập lại`; `Thử lại` gửi lại request; `401` thật chuyển `/login` không lặp; `Đăng nhập lại` xóa phiên cục bộ rồi về `/login` (2026-12-16)                                                                                                                                                                 |
| Next.js production build      | `pnpm --filter @seatly/web build` + `next start` smoke                      | Pass (2026-12-16): Next 15.5.29 compile/lint/typecheck pass, tạo 20 static pages; `/login` 200, `/manage/dashboard` 307 về `/login?redirect=%2Fmanage%2Fdashboard`, `/api/auth/refresh-token` không cookie trả 401                                                                                                                                                                   |

- Not run / unknown (tại thời điểm đóng task): test `403/404` chéo tenant cấp resource (thuộc M2 — Thực đơn, bàn, QR, khi có endpoint nghiệp vụ đầu tiên). Cập nhật 2026-12-20: đã xác minh `403/404` chéo tenant trên resource M2–M4 qua e2e/UI live; ba follow-up `medium` auth vẫn còn mở trong [report-auth-review-followups-2026-12-16.md](report-auth-review-followups-2026-12-16.md).

## Links

- Knowledge: [Roadmap](../../../knowledge/product/roadmap-implementation.md), [Feature catalog](../../../knowledge/product/reference-feature-catalog.md), [Frontend pages](../../../knowledge/product/reference-frontend-pages.md), [Cơ chế xác thực](../../../knowledge/architecture/architecture-authentication.md)
- Research: không
- Shared: không

## Status history

| Date       | From   | To     | Reason                                                                                                                                                                              |
| ---------- | ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-16 | —      | active | Tạo task trước khi triển khai frontend M1; backend auth slice đã hoàn tất và được kiểm chứng cục bộ                                                                                 |
| 2026-12-16 | active | done   | Đạt gate M1: auth/role/tenant HTTP e2e pass (8/8; tổng e2e 13/13), Next.js production build pass, hai finding `high` đã xử lý; xác minh 403/404 chéo tenant resource chuyển sang M2 |

## Result

M1 đạt gate ngày 2026-12-16. Backend auth slice, frontend BFF + HttpOnly cookie, staff shell, route guard/menu theo role, seed hash mật khẩu thật đã hoàn tất; kiểm chứng bằng `pnpm lint`, `pnpm typecheck`, unit test 1/1, e2e 13/13 (gồm `auth.e2e-spec.ts` 8/8), script runtime, UI live cho Owner/Kitchen/Employee và Next.js production build. Hai finding `high` của review PR về refresh phiên đã được xử lý và kiểm chứng lại. Các finding `medium` đã ghi nhận thành follow-up trước production tại [report-auth-review-followups-2026-12-16.md](report-auth-review-followups-2026-12-16.md). Xác minh `403/404` chéo tenant trên resource nghiệp vụ đầu tiên thuộc M2 — Thực đơn, bàn, QR khi endpoint đầu tiên xuất hiện; M1 chỉ kiểm chứng tenant ở auth và SQL tenant skeleton.

## Close checklist

- [x] Goal and outcome are recorded.
- [x] Material claims are classified.
- [x] Completion proof is claim-matched and linked, or `not run` is stated explicitly.
- [x] Missing capabilities and unknowns are recorded.
- [x] Delivery status is recorded (PR #20 chuẩn bị merge vào `dev`).
- [x] Open issues and residual risks are listed.
- [x] Không cần handoff riêng; follow-up `medium` nằm trong report đính kèm task.
- [x] Related knowledge, research, and shared resources are linked.
- [x] The task is moved to the correct status folder.
- [x] `TASKS.md` is updated.
