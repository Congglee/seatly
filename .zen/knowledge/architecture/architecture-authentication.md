---
title: Cơ chế xác thực trong web app Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Cơ chế xác thực trong web app Seatly

> TL;DR: Staff đăng nhập bằng email + mật khẩu qua Next.js BFF; token chỉ nằm trong cookie `HttpOnly` (`accessToken`, `refreshToken`). Backend NestJS cấp access JWT 15 phút và refresh token opaque lưu SHA-256 trong DB, TTL trượt 7 ngày, rotate atomic bằng transaction. Tenant và role lấy từ membership gắn với user, không tin `restaurantId` client gửi. M2 bổ sung phiên guest theo QR qua BFF `/api/guest/*`; M3/M6 tách guest credential thành JWT riêng (`scope: guest_session`, TTL 24h) gắn `sessionId` + `tabId` (không có tài khoản guest), BFF lưu cookie HttpOnly `guestTabId` + `guestTabToken`, forward Bearer và strip token khỏi response browser. Các endpoint staff dùng `@Roles(...)` và tenant scoping.

## 1. Phạm vi và nguyên tắc

- Đối tượng của tài liệu: `OWNER`, `EMPLOYEE`, `KITCHEN` đăng nhập web app; mô tả implementation đang có cập nhật đến 2026-12-27 (Observed), không phải quyết định nghiệp vụ mới.
- Quyết định/quy tắc nền: `D-001`, `D-010`, `D-032`, `OQ-DB-08`, `BR-080`, `BR-081`, `BR-100`; chi tiết schema ở [Schema nhóm danh tính và tenant](./database/schema-identity-tenancy.md).
- Chưa làm và không nằm trong M1: đăng ký, quên mật khẩu/OTP, 2FA, Google OAuth, bảng Role/Permission động, `Device`, revoke cả họ refresh token, tài khoản guest. PR #26 đã bổ sung hạ tầng `EmailService` (Resend) + template `OtpEmail` trong `SharedModule` nhưng chưa nối luồng OTP/quên mật khẩu/2FA.
- Ba lớp chính: browser chỉ giữ profile hiển thị; Next.js BFF giữ cookie phiên và gọi NestJS API; NestJS kiểm tra token, quyền, tenant và ghi DB qua Prisma + Neon.
- Nguyên tắc quan trọng: Next.js middleware/route guard chỉ điều hướng và che UI; mọi endpoint nghiệp vụ sau này vẫn phải tự kiểm tra quyền và lọc dữ liệu theo `restaurantId` ở backend.

## 2. Kiến trúc tổng thể

Sơ đồ dưới đây cho thấy đường đi của phiên staff từ trình duyệt tới database.

```mermaid
flowchart LR
  Browser["Browser / Client Components"] -->|"same-origin /api/auth/* + cookies"| BFF["Next.js BFF Route Handlers"]
  BFF -->|"JSON + Bearer access token"| API["NestJS API /auth/*"]
  API --> DB["PostgreSQL / Prisma"]
  Server["Server Components + middleware"] -->|"read cookie, call /auth/me"| API
  Browser --> Server
```

| Lớp                  | Trách nhiệm                                                                             | Vị trí chính                                                                        |
| -------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Browser              | Form login, profile context, gọi same-origin `/api/...`; không giữ token                | `apps/web/src/app/(public)/(auth)`, `providers/auth-provider.tsx`, `lib/http.ts`    |
| Next.js BFF          | Nhận request từ trình duyệt, gọi NestJS, set/xóa cookie `HttpOnly`, trả profile an toàn | `apps/web/src/app/api/auth/*/route.ts`, `lib/auth/cookies.ts`, `lib/auth/server.ts` |
| Next.js server guard | Kiểm tra profile và role để chặn/điều hướng trang quản trị                              | `apps/web/src/middleware.ts`, `lib/auth/guards.ts`, `app/manage/**/page.tsx`        |
| NestJS AuthModule    | Login/refresh/logout/me, ký và verify token, rotate refresh token, rate limit           | `apps/api/src/routes/auth/`, `shared/services/`, `shared/guards/`                   |
| Database             | Lưu user, membership, quán, refresh token đã hash                                       | `apps/api/prisma/schema.prisma`; DB Neon `seatly_db`                                |

## 3. Mô hình dữ liệu danh tính và tenant

| Bảng             | Cột quan trọng                                                                                                | Vai trò                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `users`          | `id`, `email` unique, `password_hash`, `display_name`, `avatar_url`, timestamps                               | Tài khoản đăng nhập toàn cục, không gắn trực tiếp vào quán                       |
| `memberships`    | `id`, `user_id` unique, `restaurant_id`, `role`, `status`, timestamps                                         | Liên kết user–quán–vai trò; nguồn tenant và quyền cho mọi request staff          |
| `restaurants`    | `id`, `name`, `status` (`ACTIVE`/`SUSPENDED`)                                                                 | Tenant gốc; mọi dữ liệu nghiệp vụ trỏ về `restaurant_id`                         |
| `refresh_tokens` | `id`, `user_id`, `token_hash` unique, `expires_at`, `revoked_at`, `replaced_by_token_id` unique, `created_at` | Lưu SHA-256 của refresh token; `replaced_by_token_id` ghi nhận rotation một bước |

- `StaffRole` hiện có `OWNER`, `EMPLOYEE`, `KITCHEN`; `MembershipStatus` có `ACTIVE`/`INACTIVE`. Một user có tối đa một membership (`memberships.user_id` unique), tức một quán và một role trong phạm vi hiện tại.
- `refresh_tokens.replaced_by_token_id` là unique và có CHECK rotation: nếu có giá trị thì token cũ phải có `revoked_at` và không tự trỏ vào chính nó. Chain-walk/family revoke chưa làm (`D-032`).
- `restaurantId` trong access token và trong response `/auth/me` luôn lấy từ membership của user đã xác thực; API hiện không nhận `restaurantId` từ client cho mục đích phân quyền.

## 4. Token, mật khẩu và vòng đời phiên

| Thành phần    | Cơ chế hiện tại                                                                      | Ghi chú                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Access token  | JWT `HS256`, TTL 15 phút (`ACCESS_TOKEN_TTL_SECONDS = 900`)                          | Payload gồm `userId`, `membershipId`, `restaurantId`, `role`, `uuid`, `iat`, `exp`; ký bằng `ACCESS_TOKEN_SECRET` (tối thiểu 32 ký tự) |
| Refresh token | Chuỗi ngẫu nhiên opaque 32 byte base64url; DB chỉ lưu SHA-256 hex trong `token_hash` | TTL trượt 7 ngày (`REFRESH_TOKEN_TTL_MS`); mỗi lần refresh cấp token mới và hạn mới                                                    |
| Mật khẩu      | `bcryptjs`, salt rounds 10 qua `HashingService`                                      | Seed đọc `SEED_STAFF_PASSWORD` local, hash khi seed; không hard-code mật khẩu trong repo                                               |

- `TokenService` ký access token bằng `JwtService`; refresh token do `randomBytes(32)` sinh, `hashRefreshToken` dùng SHA-256 trước khi lưu. `uuid` trong JWT giúp hai token ký cùng giây không trùng nhau.
- `AccessTokenGuard` verify chữ ký và hạn JWT rồi gắn payload vào `request.user`; guard không query DB nên membership bị ngưng có thể còn dùng access token cũ tối đa 15 phút (tradeoff đã chốt). `GET /auth/me` và refresh vẫn kiểm tra lại membership/restaurant trong DB.
- Rotate refresh token nằm trong transaction ở `AuthRepository.rotateRefreshToken`: tạo row mới trước, rồi `updateMany` row cũ với điều kiện `id`, `userId`, `revokedAt: null`, `expiresAt > now`; nếu `count !== 1` thì ném conflict và rollback. Chỉ một request đồng thời thắng.
- Token đã rotate nhưng còn hạn trả `409 Error.RefreshTokenConflict`; token không tồn tại, hết hạn hoặc đã bị logout revoke trả `401 Error.InvalidRefreshToken`; membership/quán không `ACTIVE` trả `403`.
- Mọi refresh token staff đi qua một đường duy nhất ở phía trình duyệt: `http` gặp `401` kèm header `x-seatly-auth-refresh` từ BFF nghiệp vụ hoặc `/api/auth/me` sẽ gọi `refreshStaffSession` (promise dùng chung trong tab, tuần tự hóa giữa các tab bằng Web Lock `seatly-auth-refresh`), rồi retry request một lần. BFF nghiệp vụ và `/api/auth/me` không tự gọi `/auth/refresh-token`; backend vẫn là nơi bảo đảm single-use. Client có timeout 20 giây cho chờ lock và 20 giây cho request refresh; BFF giới hạn chờ backend auth 15 giây (`AUTH_BACKEND_TIMEOUT_MS`). Xung đột `409` được retry ngắn một lần trong lock; nếu vẫn `409` thì client xóa cookie cục bộ và coi phiên hết hạn thay vì lặp vô hạn.

## 5. Backend NestJS

### 5.1. Endpoint

| Endpoint                   | Xác thực                              | Đầu vào                                                                                      | Kết quả / lỗi chính                                                                                                                                                                                              |
| -------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/login`         | `@IsPublic()` + `LoginRateLimitGuard` | `email` (trim, lowercase, tối đa 254), `password` (1–100)                                    | Trả `accessToken`, `refreshToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`; `401 Error.InvalidCredentials`, `403 Error.InactiveMembership`/`Error.RestaurantSuspended`, `429 Error.TooManyLoginAttempts` |
| `POST /auth/refresh-token` | `@IsPublic()`                         | `refreshToken`                                                                               | Trả bộ token mới + expiry; `401 Error.InvalidRefreshToken`, `409 Error.RefreshTokenConflict`, `403` nếu membership/quán ngưng                                                                                    |
| `POST /auth/logout`        | Bearer (global guard)                 | `refreshToken` trong body                                                                    | Revoke token thuộc đúng `userId`; trả message; `401` nếu không tìm thấy token chưa revoke                                                                                                                        |
| `GET /auth/me`             | Bearer (global guard)                 | Không                                                                                        | Trả `id`, `email`, `displayName`, `avatarUrl`, `membershipId`, `restaurantId`, `restaurantName`, `role`; `403` nếu membership/quán ngưng                                                                         |
| `PATCH /auth/me`           | Bearer + `@Roles(OWNER, EMPLOYEE)`    | `displayName?` (2–100), `avatarUrl?` (UploadThing `*.ufs.sh`/`*.ufs.io`, `null`/rỗng để xóa) | Cập nhật hồ sơ của chính mình, trả profile kèm `avatarUrl`; `Kitchen` nhận `403`, URL ngoài UploadThing nhận `422`                                                                                               |

### 5.2. Guard, validation và rate limit

- `AuthenticationGuard` là global guard trong `SharedModule`: mặc định mọi route cần `Bearer`, trừ route gắn `@IsPublic()`; decorator `@Auth` hỗ trợ điều kiện `And`/`Or`. `AccessTokenGuard` đọc header `Authorization: Bearer ...`, báo `Error.MissingAccessToken`/`Error.InvalidAccessToken` khi thiếu/sai.
- `@ActiveUser(field?)` đọc payload đã verify từ `request.user`; controller không nhận `userId` từ body. `RolesGuard` global đọc metadata `@Roles(...)`, so với `user.role` và trả `403 Error.Forbidden` nếu sai. Các endpoint M2 (`/menu`, `/tables`, `/sessions`) đã gắn `@Roles(...)` thật; riêng quy tắc `HIDDEN`/`INACTIVE` chỉ Owner được kiểm thêm trong service.
- DTO dùng Zod strict qua `nestjs-zod` (`LoginBodySchema`, `RefreshTokenBodySchema`, ...), response có `@ZodSerializerDto`; message lỗi backend/Next server viết bằng tiếng Anh dạng mã `Error.*`, client map sang tiếng Việt.
- `LoginRateLimitGuard` giới hạn 5 lần/phút theo cặp `ip|email` chuẩn hóa lowercase, lưu trong `Map` bộ nhớ; vượt ngưỡng trả `429`. Global `ThrottlerBehindProxyGuard` áp dụng thêm 60 request/60 giây và 200 request/120 giây theo `req.ips[0] ?? req.ip` (`main.ts` đặt `trust proxy` là `loopback`).
- Config env ở `apps/api/src/shared/config.ts`: tự đọc `.env` nếu có, validate bằng Zod `NODE_ENV`, `PORT`, `DATABASE_URL`, `ACCESS_TOKEN_SECRET` (tối thiểu 32 ký tự), `UPLOADTHING_TOKEN`, `RESEND_API_KEY`, `MAIL_FROM` (ba biến sau optional; service upload/email fail rõ khi chưa cấu hình), fail fast khi biến bắt buộc thiếu/sai. `PrismaService` dùng `PrismaNeon` với `DATABASE_URL` pooled.
- Seed tạo 3 tenant (`Quán A - Quota`, `Quán B - Demo`, `Quán C - Tenant`), mỗi tenant có staff `OWNER`/`EMPLOYEE`/`KITCHEN` theo mẫu `<role>.<tenant>@seatly.local`; mật khẩu lấy từ `SEED_STAFF_PASSWORD` trong `.env` local.

## 6. BFF Next.js và phía trình duyệt

### 6.1. Cookie và Route Handlers

- Cookie `accessToken`/`refreshToken` có `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` chỉ bật ở production, `Expires` lấy từ timestamp backend trả về. Xóa cookie dùng `Max-Age=0` + `Expires` epoch; JavaScript trình duyệt không đọc/ghi được token.
- `POST /api/auth/login`: đọc body, gọi NestJS `/auth/login`; nếu thành công gọi tiếp `/auth/me` bằng access token để lấy profile; chỉ khi có profile mới set cookie và trả `{ data: profile, message }`. Lỗi mạng backend trả `503`, backend từ chối trả nguyên status, không tải được profile trả `502`.
- `POST /api/auth/refresh-token`: đọc cookie refresh; thiếu cookie trả `401` và xóa cookie; backend `409` trả `409 Session refresh conflict.` **không** set/xóa cookie; backend `401/403` trả `401` và xóa cookie; timeout 15 giây hoặc lỗi mạng trả `503` giữ nguyên cookie để thử lại; thành công set cặp cookie mới và chỉ trả `accessTokenExpiresAt`/`refreshTokenExpiresAt` (không trả token trong JSON).
- `GET /api/auth/me`: gọi `/auth/me` bằng access cookie và không tự refresh token. Nếu thiếu access hoặc backend trả `401` thì trả `401` kèm header `x-seatly-auth-refresh` khi còn refresh cookie để client refresh rồi retry; nếu không có refresh cookie thì trả `401` và xóa cookie. Backend trả `403` (membership/quán không `ACTIVE`) được đổi thành `401` và xóa cookie, không kích hoạt refresh.
- `PATCH /api/auth/me`: đọc JSON body và forward qua `forwardStaffRequest` tới `PATCH /auth/me`; access hết hạn trả `401` kèm header refresh để client refresh rồi retry đúng một lần.
- `POST /api/auth/logout`: nếu thiếu access hoặc backend trả `401` thì thử refresh một lần rồi gọi `/auth/logout`; các lời gọi backend có timeout 15 giây. Body `{ local: true }` bỏ qua backend và chỉ xóa cookie, dùng khi client dọn phiên stale sau xung đột `409` không thể cứu. Mọi lỗi backend/network bị bắt để vẫn xóa cookie trình duyệt và luôn trả `200 { message: 'Logged out successfully.' }`. Đây là điểm còn nợ: nếu backend không revoke được, refresh token trong DB có thể còn hiệu lực tối đa 7 ngày (xem ghi chú follow-up).
- `lib/auth/server.ts`: `fetchBackend` dùng `NEXT_PUBLIC_API_URL` (mặc định `http://localhost:8080`), `cache: 'no-store'` và nhận `timeoutMs` tùy chọn; các lời gọi auth dùng `AUTH_BACKEND_TIMEOUT_MS = 15 giây`. `getCurrentProfile` (bọc `cache`) đọc cookie `accessToken` rồi gọi `/auth/me`, trả `null` nếu thiếu/lỗi. Server Component không tự refresh token; khi cần khôi phục phiên sẽ điều hướng sang `/refresh-token`.
- `forwardStaffRequest` trong `lib/auth/backend-proxy.ts`: chỉ forward request bằng access cookie; nếu thiếu access hoặc backend trả `401` thì trả `401` kèm header `x-seatly-auth-refresh` (còn refresh cookie) hoặc `401` xóa cookie (không còn refresh cookie); không còn tự gọi `/auth/refresh-token` hay set cookie mới.

### 6.2. Middleware, route guard và trang

- `middleware.ts` chỉ chạy trên `/`, `/manage`, `/manage/:path*`: vào vùng `/manage` mà không có cookie refresh thì chuyển `/login?redirect=<pathname>`; có refresh nhưng thiếu access thì chuyển `/refresh-token?redirect=<pathname>`; có cả hai thì cho qua. Vào `/` khi có refresh mà thiếu access thì chuyển `/refresh-token?redirect=/`; còn lại cho Next xử lý.
- `/refresh-token` là trang client dùng chung `refreshStaffSession` (singleflight + Web Lock): lần đầu hiển thị loader toàn màn hình; thành công xóa cache TanStack Query rồi chuyển tới path an toàn (mặc định `/`, từ chối `//` và `/\`); `401/403` (kể cả `409` terminal sau retry đã xóa cookie cục bộ) xóa cache và chuyển `/login`; lỗi mạng/timeout/`5xx` ở lại trang, hiển thị card lỗi tiếng Việt với `Thử lại` và `Đăng nhập lại`. Bấm `Thử lại` giữ nguyên card, disable nút và hiện `Đang thử lại...` thay vì quay lại overlay; `Đăng nhập lại` gọi logout để xóa cookie rồi về `/login`, không tự chuyển hướng khi lỗi tạm thời để tránh vòng lặp.
- `requireStaffProfile(allowedRoles?)` ở `lib/auth/guards.ts`: lấy profile từ `getCurrentProfile`; không có profile thì chuyển `/refresh-token?redirect=/manage/dashboard` nếu còn refresh cookie, ngược lại `/login`; sai role thì chuyển về `getRoleHomePath(role)` (`OWNER` → `/manage/dashboard`, `EMPLOYEE` → `/manage/orders`, `KITCHEN` → `/manage/kitchen`).
- `app/manage/layout.tsx` gọi `requireStaffProfile()`, bọc `AuthProvider` với profile và render panel. `/` lấy profile rồi điều hướng về trang chủ theo role hoặc `/login`; `/login` nếu đã có profile thì về trang chủ theo role, nếu thiếu access mà có refresh cookie thì sang `/refresh-token?redirect=/`.

| Trang quản trị                                                           | Role được phép ở server guard |
| ------------------------------------------------------------------------ | ----------------------------- |
| `/manage/dashboard`                                                      | `OWNER`                       |
| `/manage/orders`, `/manage/tables`, `/manage/dishes`, `/manage/settings` | `OWNER`, `EMPLOYEE`           |
| `/manage/cashier-shifts`                                                 | `OWNER`, `EMPLOYEE`           |
| `/manage/kitchen`                                                        | `OWNER`, `KITCHEN`            |
| `/manage/accounts`, `/manage/payment-reviews`                            | `OWNER`                       |

- Backend chỉ cho `OWNER` ở nhóm quản trị/đối soát: `GET /reports/overview`, `GET /settings/limits`, `GET /audit-logs`, `GET /settings/payment-account`/`PUT`, `/accounts`, `/reconciliation/summary`, `/reconciliation/ledger`, `/payment-reviews` và `/payment-reviews/:id/resolve`; `EMPLOYEE`/`KITCHEN` nhận `403`, dữ liệu lọc theo `restaurantId` của membership. `/cashier-shifts` cho `OWNER`/`EMPLOYEE`, nhưng `Employee` chỉ thấy ca do mình mở và chỉ được chốt ca mình mở; trong `/manage/settings`, các tab `Nhận tiền`, `Hạn mức`, `Lịch sử` chỉ render cho `OWNER`.

### 6.3. Client auth state và HTTP

- `AuthProvider` chỉ cung cấp `profile` từ server layout, không giữ token. `http` phát event `seatly:unauthorized` khi request không phải login/logout/refresh nhận `401` cuối cùng hoặc khi refresh thất bại `401/403`; `AuthProvider` nghe event, gọi `queryClient.clear()`, `router.replace('/login')`, `router.refresh()`.
- `http.ts` gọi same-origin (`credentials: 'same-origin'`, `cache: 'no-store'`), tự gắn JSON body; không tự gắn `Authorization`, không đọc/ghi `localStorage`. Khi response `401` có header `x-seatly-auth-refresh`, `http` gọi `refreshStaffSession` (bỏ qua nếu một refresh khác đã hoàn tất sau khi request bắt đầu) rồi retry request đúng một lần. `lib/auth/refresh-session.ts` gộp các lời gọi đồng thời thành một promise, thực hiện `POST /api/auth/refresh-token` trong Web Lock với timeout request 20 giây và timeout chờ lock 20 giây; `HttpError` giữ `status` và payload để `auth-error.ts`/`api-error.ts` map message server sang tiếng Việt.
- `QueryProvider` tắt retry với `401/403/422`, retry tối đa một lần với lỗi khác, không refetch khi focus, mutation không retry. `authApi` có `login`, `logout`, `me`, `updateMe` đều đi qua `http` (không còn tự bọc Web Lock riêng cho `me`); `useLogoutMutation` clear cache khi thành công; `useUpdateMeMutation` cập nhật cache `['auth','me']` và làm mới danh sách tài khoản/audit; `useMeQuery` đã định nghĩa nhưng shell hiện dùng profile từ server layout.
- Menu (`constants/menu-items.ts`, `app/manage/_components/menu.tsx`) và `user-nav.tsx` lọc theo `profile.role`: Tổng quan, Đối soát giao dịch, Tài khoản chỉ `OWNER`; Đơn hàng, Bàn, Ca thu ngân, Món ăn, Cài đặt cho `OWNER`/`EMPLOYEE`; Bếp cho `OWNER`/`KITCHEN`. Tab `Nhận tiền`/`Hạn mức`/`Lịch sử` trong `/manage/settings` chỉ hiện với `OWNER`. Ẩn menu chỉ là UX; server guard và backend vẫn phải kiểm quyền.
- Đăng nhập ở `login-card.tsx` kiểm tra email/password phía UI, gọi `useLoginMutation` → `/api/auth/login`, chỉ nhận redirect nội bộ bắt đầu bằng `/manage` nếu có query `redirect`, nếu không về trang chủ theo role; đăng xuất ở menu/user nav gọi mutation logout rồi về `/login`.

## 7. Tenant scoping và phân quyền

- Tenant của request staff được xác định bởi membership gắn với `userId` đã xác thực: `login`/`refresh`/`me` đọc `membership.restaurant` và `membership.role` từ DB rồi đưa `restaurantId`, `role` vào token hoặc profile. Không có request auth nào nhận `restaurantId` hay `role` từ client để quyết định tenant/quyền.
- Membership hoặc quán phải `ACTIVE` ở login, refresh và `/auth/me`; access token stateless không kiểm tra lại DB nên thay đổi trạng thái membership có thể trễ tối đa 15 phút trên endpoint chỉ dựa vào `AccessTokenGuard`.
- `RolesGuard` + `@Roles(...)` đã gắn vào các endpoint nghiệp vụ M2 (`/menu`, `/tables`, `/sessions`); service/repository luôn lọc theo `restaurantId` trong token và trả `404` cho resource chéo tenant (category/món/tuỳ chọn/bàn/phiên). Các trang web vẫn chặn role/menu ở server guard; backend là lớp kiểm quyền cuối.
- Kiểm thử hiện có: `apps/api/test/auth.e2e-spec.ts` gọi HTTP qua Nest app + `supertest` cho login/refresh/logout/`/auth/me`, role guard, rate limit, trạng thái membership/quán; `apps/api/test/menu-tables.e2e-spec.ts` kiểm tra role M2, resource chéo tenant trả `404`, QR đúng bàn, một phiên mở mỗi bàn và guest menu; `apps/api/test/order-kitchen.e2e-spec.ts` kiểm tra order/kitchen, quyền, realtime room theo tenant/session, token realtime hết hạn và membership/quán không hợp lệ; `apps/api/test/tenant-isolation.e2e-spec.ts` kiểm tra dữ liệu seed và truy vấn SQL theo `restaurant_id`; `apps/api/test/app.e2e-spec.ts` kiểm tra `/health`; các suite M4 `service-requests.e2e-spec.ts`, `checkout.e2e-spec.ts`, `reports.e2e-spec.ts`, `guardrails.e2e-spec.ts` kiểm tra quyền Owner/Employee/Kitchen, tenant isolation, thanh toán/QR/SePay, đối soát, ca thu ngân, báo cáo, audit và quota; `demo-flow.e2e-spec.ts` chạy trọn luồng MVP. Sau `D-047`, bộ e2e API có 72 case (gồm cô lập tab, chuyển món/cả đợt, trả từng tab, SePay theo tab); mốc lịch sử M5 ngày 26/12/2026 đạt 10/10 suite, 69/69 test (543s), còn đợt ngày 27/12/2026 đạt 71/72 ở lần chạy full đầu do một assertion schema `menu-tables`, sửa và chạy lại suite đó 9/9 — tổng 72/72 case đạt qua các lần chạy; xem [multi-tab](../../tasks/done/multi-tab-billing/multi-tab-billing.md) và [m5-hardening](../../tasks/done/m5-hardening/m5-hardening.md). Fixture/token test được dọn sau khi chạy.

## 8. Hiện trạng và khoảng trống cần biết

- Đã triển khai backend auth M1, frontend BFF/cookie/session, route guard/menu theo role, `/manage/kitchen` (đã nối API thật ở M3), seed hash mật khẩu thật; đã kiểm chứng bằng `pnpm lint`, `pnpm typecheck`, unit test 1/1, e2e 13/13 (gồm `auth.e2e-spec.ts` 8/8), script runtime BFF/API + UI live cho 3 role và Next.js production build (chi tiết trong task entry).
- Đã xử lý hai finding `high` của review PR về refresh phiên: phân biệt conflict `409` với token hết hạn/không hợp lệ `401`, BFF không xóa cookie khi conflict, giữ cookie mới khi `/api/auth/me` lỗi sau rotation, khóa refresh giữa các tab; trang `/refresh-token` có trạng thái lỗi/thử lại thay vì lặp chuyển hướng.
- Còn nợ đã ghi nhận cho follow-up (không chặn demo/MVP nhưng cần trước production): logout luôn trả `200` dù backend chưa xác nhận revoke; rate limit đăng nhập/global throttler đang thấy IP của BFF thay vì IP client; `LoginRateLimitGuard` giữ `Map` bucket hết hạn không giới hạn. BFF nghiệp vụ dùng helper chung `apps/web/src/lib/auth/backend-proxy.ts`: chỉ forward access cookie, trả `401` kèm header `x-seatly-auth-refresh` để client refresh một lần qua `refreshStaffSession`, không tự gọi refresh; xóa cookie khi phiên hết hạn.
- M3 bổ sung guest credential JWT riêng (`scope: guest_session`, TTL 24h); từ `D-047` token trả từ `POST /guest/tables/:qrToken/tabs` hoặc `POST /guest/tables/:qrToken/tabs/:tabId/join`, chứa `sessionId` + `tabId`; BFF lưu cookie HttpOnly `guestTabId` + `guestTabToken`, forward Bearer lên API `/guest/tabs/:tabId/...` và strip token khỏi response browser; realtime token kiểm tra membership/restaurant, socket ngắt theo `exp`, client retry/backoff và refetch REST sau mỗi lần connect (review fix F-001, F-002, F-003, F-005).
- PR #24 bổ sung upload ảnh món qua UploadThing (`POST /uploads/images`, `UploadsController`/`UploadsService`, BFF `/api/uploads/images`, `DishImageUpload`; chỉ Owner/Employee); PR #26 bổ sung `EmailService` (Resend) + template `OtpEmail` (React Email) trong `SharedModule`, chưa nối luồng auth OTP; PR #32 bổ sung quản lý tài khoản nhân viên và audit `MEMBERSHIP`; PR #35 bổ sung ảnh đại diện (`users.avatar_url`, UploadThing, `PATCH /auth/me` cho Owner/Employee). Commit `59cc08d` ổn định refresh phiên staff bằng singleflight/Web Lock và retry `409` có kiểm soát.
- Các lần kiểm tra gần nhất: ngày 26/12/2026 theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md), API/web lint exit 0 (web còn 1 cảnh báo có sẵn tại `menu-dish-card.tsx`), typecheck, unit test (API 1/1, web 10/10) và build (web build sinh 51/51 static pages, gồm 16 page route; API build pass) đạt; web có thêm ảnh món/avatar, loading UX và làm mới UI/UX (Phosphor Icons); full e2e 10/10 suite, 69/69 test đạt liên tục bằng `--runInBand` trên Neon `seatly_db` (543s, gồm 24 ca `checkout.e2e-spec.ts`). Ngày 27/12/2026, sau multi-tab: API lint/typecheck/unit 1/1, web typecheck/lint (cùng 1 cảnh báo `<img>` có sẵn)/test 10/10, API e2e 72/72 case qua các lần chạy, UI live xác thực tab, checkout/SePay theo tab; chi tiết trong [hồ sơ multi-tab](../../tasks/done/multi-tab-billing/multi-tab-billing.md). Bộ ảnh chụp giao diện thật nằm ở `.zen/shared/assets/screenshots/` và đã được chụp lại ngày 27/12/2026 theo UI nhiều tab. Xác minh `403/404` chéo tenant trên resource nghiệp vụ M2 đã hoàn tất bằng HTTP test và UI live; follow-up `medium` của M1 vẫn theo dõi tại [Ghi chú follow-up review](../../tasks/done/identity-tenant/report-auth-review-followups-2026-12-16.md).

## Liên kết

- [Schema nhóm danh tính và tenant](./database/schema-identity-tenancy.md)
- [Authentication trong NestJS](../nestjs/pattern-nestjs-authentication.md)
- [Guard, decorator xác thực và phân quyền](../nestjs/pattern-nestjs-guards-and-authorization.md)
- [Phiên đăng nhập, refresh token và BFF trong Next.js](../nextjs/pattern-nextjs-auth-session-refresh.md)
- [Route Handlers và BFF](../nextjs/pattern-nextjs-route-handlers-and-bff.md)
- [Middleware và phân quyền](../nextjs/pattern-nextjs-middleware-and-authorization.md)
- [Task M1 — Danh tính và tenant](../../tasks/done/identity-tenant/identity-tenant.md)
- [Roadmap triển khai](../product/roadmap-implementation.md), [Feature catalog](../product/reference-feature-catalog.md), [Page và khoảng trống frontend](../product/reference-frontend-pages.md)
