---
title: Cơ chế xác thực trong web app Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Cơ chế xác thực trong web app Seatly

> TL;DR: Browser chỉ giữ token trong cookie `HttpOnly`; Next.js BFF đọc cookie rồi gắn `Authorization: Bearer` khi gọi NestJS API. Nhân viên đăng nhập bằng email/mật khẩu, nhận access JWT 15 phút và refresh token opaque 7 ngày, rotate mỗi lần refresh. Khách quét QR nhận JWT gắn với tab, sống 24 giờ và không có refresh token. Backend kiểm token, membership và trạng thái quán trên mỗi request; đây là lớp phân quyền cuối cùng, còn guard ở Next.js chỉ lo điều hướng UI.

Các mô tả hành vi bên dưới là **[Observed]** từ code và test. Nhận định suy ra từ code được đánh dấu **[Derived]**.

## 1. Tổng quan

```mermaid
flowchart LR
  Browser["Browser"] -->|"request same-origin + cookie HttpOnly"| BFF["Next.js BFF"]
  BFF -->|"Authorization: Bearer"| API["NestJS API"]
  API --> DB[("PostgreSQL")]
  API -->|"emit theo room"| Socket["Socket.IO"]
  Socket <-->|"realtime JWT trong handshake"| Browser
```

Bốn loại token đang dùng:

| Token                       | Dùng cho                          | Hạn          | Nơi giữ / cách ký                                                                     |
| --------------------------- | --------------------------------- | ------------ | ------------------------------------------------------------------------------------- |
| `accessToken` (JWT HS256)   | Nhân viên gọi API qua BFF         | 15 phút      | Cookie `accessToken` (`HttpOnly`), ký bằng `ACCESS_TOKEN_SECRET` (tối thiểu 32 ký tự) |
| `refreshToken` (opaque)     | Gia hạn phiên nhân viên           | 7 ngày trượt | Cookie `refreshToken` (`HttpOnly`); DB chỉ lưu SHA-256 hex                            |
| `guest_session` (JWT HS256) | Khách thao tác trên tab           | 24 giờ       | Cookie `guestTabToken` + `guestTabId` (`HttpOnly`)                                    |
| `realtime` (JWT HS256)      | Mở Socket.IO cho staff hoặc khách | 5 phút       | Client gửi trong handshake; secret dẫn xuất từ `ACCESS_TOKEN_SECRET`                  |

Cookie auth của nhân viên có `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` chỉ bật ở production và `Expires` lấy theo mốc thời gian backend trả về. Cookie guest dùng các thuộc tính `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` ở production nhưng đặt `maxAge` 24 giờ (không đặt `Expires`).

## 2. Đăng nhập và token của nhân viên

Nhân viên đăng nhập bằng email và mật khẩu. Backend tìm user theo email, so khớp mật khẩu bằng `bcryptjs` (salt rounds 10), rồi kiểm tra membership và quán đều `ACTIVE`. Sai thông tin đăng nhập trả `401 Error.InvalidCredentials`; membership không active hoặc quán bị treo trả `403`. Mỗi user có tối đa một membership do `memberships.user_id` unique; chi tiết bảng nằm ở [schema danh tính và tenant](./database/schema-identity-tenancy.md).

Access token là JWT HS256 sống 15 phút, payload gồm `userId`, `membershipId`, `restaurantId`, `role`, `uuid`, `iat`, `exp`. Refresh token là chuỗi ngẫu nhiên 32 byte mã hóa base64url; DB lưu hash SHA-256 hex, không lưu token gốc. Mỗi lần refresh, backend tạo token mới rồi thu hồi token cũ trong cùng transaction, chỉ request đầu tiên cập nhật được hàng cũ nên chỉ một request thắng.

Các lỗi chính của luồng refresh:

- Token đã rotate nhưng còn hạn bị dùng lại: `409 Error.RefreshTokenConflict`.
- Token hết hạn, đã thu hồi (không có token thay thế) hoặc không tồn tại: `401 Error.InvalidRefreshToken`.
- Field `refreshToken` thiếu hoặc rỗng bị Zod validation trả `422`; nếu thiếu cookie refresh, route BFF `/api/auth/refresh-token` trả `401` với message `Missing refresh token.`
- Membership hoặc quán không còn `ACTIVE`: `403 Error.InactiveMembership` hoặc `403 Error.RestaurantSuspended`.

## 3. Guard backend, vai trò và tenant

`SharedModule` đăng ký global `AuthenticationGuard` và `RolesGuard`. Mặc định mọi route cần Bearer; route công khai gắn `@IsPublic()`, còn `@Auth()` hỗ trợ kết hợp guard theo `And`/`Or`. `AccessTokenGuard` verify JWT rồi query DB membership theo `membershipId`, đối chiếu `userId` và `restaurantId`, sau đó kiểm tra membership và quán `ACTIVE`. Guard này không hoàn toàn stateless, nhưng `role` vẫn lấy từ JWT, nên đổi role trong DB có thể trễ tới lần refresh kế tiếp (tối đa 15 phút) **[Derived]**. Khi Owner đổi mật khẩu, role hoặc status của nhân viên khác qua `/accounts`, backend thu hồi toàn bộ refresh token của user đó trong cùng transaction. Lần refresh kế tiếp nhận `401` nên nhân viên phải đăng nhập lại; access token cũ vẫn mang role cũ tới `exp` (tối đa 15 phút) nếu membership còn `ACTIVE`. `RolesGuard` đọc `role` trong payload; `@ActiveUser()` lấy payload đã gắn vào request. Tenant luôn lấy từ membership/token, không lấy `restaurantId` do client gửi.

Ở Next.js, `middleware.ts` chỉ kiểm tra thô cookie ở `/manage` (thiếu refresh thì về `/login`, thiếu access thì sang `/refresh-token`) và ở `/` (có refresh mà thiếu access thì sang `/refresh-token`). Server guard `requireStaffProfile()` gọi `/auth/me` bằng access cookie rồi redirect theo role. Ví dụ dashboard/accounts/payment-reviews chỉ cho `OWNER`; orders/tables/cashier-shifts/dishes/settings cho `OWNER` và `EMPLOYEE`; kitchen cho `OWNER` và `KITCHEN`. Lớp này bảo vệ UI và điều hướng, không thay thế kiểm quyền ở API.

Backend là lớp kiểm quyền cuối cùng qua `@Roles`. Ví dụ nhóm accounts, reports, limits, audit, reconciliation, payment-reviews và cấu hình tài khoản nhận tiền chỉ cho `OWNER`; sessions, tabs, orders, checkout và ghi menu cho `OWNER` + `EMPLOYEE`; route kitchen cho `OWNER` + `KITCHEN`; đọc menu và `PATCH /menu/items/:id/status` cho cả ba role. Xem thêm [guard và phân quyền NestJS](../nestjs/pattern-nestjs-guards-and-authorization.md) và [middleware, phân quyền Next.js](../nextjs/pattern-nextjs-middleware-and-authorization.md).

| Lớp                  | Vai trò chính                                                     |
| -------------------- | ----------------------------------------------------------------- |
| `middleware.ts`      | Kiểm tra cookie thô và redirect; không kiểm chữ ký token hay role |
| Server guard Next.js | Gọi `/auth/me`, chặn trang theo role để bảo vệ UI                 |
| BFF route `/api/**`  | Đọc cookie, gắn Bearer, set/xóa cookie, chuẩn hóa lỗi             |
| NestJS API           | Verify token, kiểm tra membership/quán, `@Roles`, lọc tenant      |
| Socket.IO gateway    | Verify token ở handshake, chia room, ngắt khi token hết hạn       |

## 4. BFF, cookie và luồng refresh

Browser không đọc được token vì cookie là `HttpOnly`. Các route nghiệp vụ dùng `forwardStaffRequest()`, helper này chỉ forward access cookie. Khi thiếu hoặc hết access token, BFF trả `401` kèm header `x-seatly-auth-refresh: 1` nếu vẫn còn refresh cookie; nếu không còn refresh cookie, BFF trả `401` và xóa cookie. Cách tách này cho phép client biết lúc nào cần refresh thay vì để BFF tự xoay token trên từng request. Xem thêm [refresh phiên trong Next.js](../nextjs/pattern-nextjs-auth-session-refresh.md) và [Route Handlers/BFF](../nextjs/pattern-nextjs-route-handlers-and-bff.md).

Gặp header đó, `http.ts` gọi `refreshStaffSession()`. Hàm này gộp các lời gọi trong cùng tab thành một promise, khóa giữa các tab bằng Web Locks tên `seatly-auth-refresh` (chờ lock tối đa 20 giây, request refresh tối đa 20 giây), rồi thử lại request ban đầu đúng một lần. `http.ts` phát sự kiện `seatly:unauthorized` (trừ các endpoint auth) khi refresh lỗi `401`/`403` hoặc khi request nhận `401` (kể cả request thử lại). Với `503`, timeout hay lỗi mạng, lỗi được ném về caller để hiện thông báo và thử lại. `AuthProvider` nghe sự kiện này, xóa Query cache, điều hướng về `/login` và gọi `router.refresh()`.

| Tình huống                        | Backend                            | BFF                                            | Client                                                |
| --------------------------------- | ---------------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| Access thiếu/hết hạn, còn refresh | `401` nếu access hết hạn           | `401` + `x-seatly-auth-refresh: 1`, giữ cookie | Gọi refresh, thử lại một lần                          |
| Refresh thành công                | `200` token mới                    | `200`, set cookie mới                          | Tiếp tục request đã lỗi                               |
| Refresh bị `401`/`403`            | `401`/`403`                        | `401`, xóa cookie                              | Về `/login`, xóa Query cache                          |
| Refresh bị `409`                  | `409 Error.RefreshTokenConflict`   | `409`, giữ cookie                              | Thử lại một lần sau 300ms; vẫn `409` thì logout local |
| Refresh lỗi mạng/timeout          | —                                  | `503`, giữ cookie                              | Hiện lỗi và nút thử lại                               |
| Logout                            | `200` sau khi revoke refresh token | Luôn xóa cookie, trả `200` dù backend lỗi      | Rời phiên                                             |

Trang `/refresh-token` gọi cùng hàm refresh. Lỗi tạm thời hiện thông báo kèm nút thử lại và đăng nhập lại; lỗi `401`/`403` chuyển thẳng về `/login`. Tham số `redirect` chỉ nhận path nội bộ bắt đầu bằng `/`, còn `//` và `/\` bị từ chối.

Khi người dùng đăng xuất, UI gọi `POST /api/auth/logout`. BFF thử gọi backend logout (tự refresh một lần nếu thiếu access hoặc access trả `401`) nhưng bỏ qua mọi lỗi, luôn xóa cookie và trả `200`; body `{ local: true }` bỏ qua backend. Backend logout yêu cầu Bearer và thu hồi đúng refresh token thuộc `userId`. Access token đã phát vẫn dùng được tới `exp`, tối đa 15 phút, vì hệ thống chưa có denylist hay `jti`; đây là điểm còn nợ.

## 5. Khách quét QR và guest session

Khách quét QR để xem bàn, tạo tab hoặc join tab qua các route public. Backend trả JWT `guest_session` sống 24 giờ, secret là `sha256(ACCESS_TOKEN_SECRET + ':guest-session')`; payload gồm `role: GUEST`, `restaurantId`, `sessionId`, `tabId`, `scope: guest_session`. BFF `forwardGuestTabEntry()` bóc token khỏi JSON, đặt hai cookie `HttpOnly` `guestTabId` và `guestTabToken` (`maxAge` 24 giờ), đồng thời xóa cookie legacy.

Các route `/guest/tabs/:tabId/*` gắn `@IsPublic()` để bỏ qua Bearer staff và dùng `GuestSessionGuard`. Guard verify JWT, kiểm tra scope/role rồi so `payload.tabId` với `tabId` trên path. Service kiểm tra thêm tab và session còn mở, quán còn `ACTIVE`. Riêng `payment-result` vẫn xem được sau khi tab hoặc session đóng nếu quán còn `ACTIVE`.

BFF `forwardGuestTabRequest()` gắn guest token vào header Bearer. Khi backend trả `401 Error.MissingGuestSessionToken`/`Error.InvalidGuestSessionToken` hoặc `404 Error.SessionNotFound`/`Error.BillTabNotFound`, BFF xóa cookie guest; BFF không có nhánh xóa riêng cho `403`. Khách không có refresh token, nên hết 24 giờ thì cần quét hoặc join lại tab **[Derived]**.

## 6. Realtime

Nhân viên gọi `POST /realtime/token` cho cả ba role; route này đi qua global authentication và `@Roles`. Service tra membership theo `membershipId`, đối chiếu `userId`, `restaurantId`, `role` và trạng thái `ACTIVE`, cùng trạng thái quán. Khách lấy token qua route guest tab đang mở. JWT realtime sống 5 phút, có `scope: realtime` và secret là `sha256(ACCESS_TOKEN_SECRET + ':realtime')`.

Gateway verify token ở handshake rồi đặt timer tự `disconnect` khi tới `exp`. Room gồm `restaurant:<id>:staff` (OWNER + EMPLOYEE), `restaurant:<id>:kitchen` (OWNER + KITCHEN), `restaurant:<id>:owner` (OWNER), `session:<id>` và `tab:<id>`. Khách chỉ vào room session và tab của mình. Sự kiện payment và review không gửi cho bếp; `paymentReviewChanged` chỉ vào room owner. Socket đã kết nối không query lại DB theo từng event, nên đổi role, membership hoặc trạng thái quán chỉ có hiệu lực ở lần xin token kế tiếp hoặc khi token hết hạn, khoảng 5 phút **[Derived]**. Xem thêm [WebSocket gateway trong NestJS](../nestjs/pattern-nestjs-websockets.md) và [Socket.IO trong Next.js](../nextjs/pattern-nextjs-realtime-socketio.md).

## 7. Rate limit, bảo vệ cookie và giới hạn

- `LoginRateLimitGuard` giới hạn 5 lần đăng nhập / 60 giây theo khóa `ip|email` (email chuẩn hóa lowercase), lưu trong `Map` của process và không dọn bucket cũ **[Observed]**. Nhiều instance API có bucket riêng **[Derived]**.
- Global throttler áp giới hạn 60 request / 60 giây và 200 request / 120 giây, khóa theo `req.ips[0] ?? req.ip`; API đặt `trust proxy` là `loopback`. BFF không forward IP client cho backend **[Observed]**, nên API nhìn thấy IP của BFF **[Derived]** và giới hạn theo IP bị dùng chung phía sau BFF.
- Cookie dựa vào `SameSite=Lax` và fetch same-origin; trong các route BFF đã đọc chưa thấy CSRF token hoặc kiểm tra `Origin`/`Referer` **[Observed]**. API dùng `helmet({ contentSecurityPolicy: false })`, `enableCors({ origin: true })`; gateway Socket.IO cũng mở `origin: true`, `credentials: true` **[Observed]**.
- Chưa có đăng ký, quên/đặt lại mật khẩu, OTP/2FA, OAuth/social hay quản lý thiết bị/phiên; cũng chưa có revoke-all theo họ token. Hiện chỉ thu hồi refresh token: một token khi logout, hoặc toàn bộ refresh token của user khi `/accounts` đổi mật khẩu/role/status. `EmailService` (Resend) đã có trong module nhưng chưa nối vào luồng auth **[Observed]**. Hệ thống cũng chưa có job dọn refresh token hết hạn; chỉ dùng một `ACCESS_TOKEN_SECRET`, không có `kid` hay key rotation **[Observed]**.
- `apps/api/test/auth.e2e-spec.ts` phủ login, refresh/rotation, dùng lại token đã rotate (`409`), hai refresh đồng thời chỉ một request thắng, logout/revoke, role, profile và rate limit đăng nhập. Test guest/realtime phủ cách ly tenant/room, tự ngắt socket khi token hết hạn và từ chối cấp token khi membership/role/quán thay đổi. Chưa thấy test tự động cho middleware, BFF, Web Lock hay luồng refresh cookie **[Observed]**.

## Nguồn đối chiếu

- Backend auth: `apps/api/src/routes/auth/*`, `apps/api/src/shared/services/token.service.ts`, `apps/api/src/shared/services/hashing.service.ts`, `apps/api/src/shared/guards/*`, `apps/api/src/shared/constants/auth.constant.ts`
- Web auth/BFF: `apps/web/src/middleware.ts`, `apps/web/src/lib/auth/*`, `apps/web/src/lib/http.ts`, `apps/web/src/providers/auth-provider.tsx`, `apps/web/src/app/api/auth/*`, `apps/web/src/app/(public)/(auth)/refresh-token/_components/refresh-token-handler.tsx`
- Guest/realtime: `apps/api/src/routes/sessions/guest.controller.ts`, `apps/api/src/routes/sessions/sessions.service.ts`, `apps/api/src/routes/realtime/*`, `apps/web/src/lib/guest/*`, `apps/web/src/app/api/guest/**`
- Schema và test: `apps/api/prisma/schema.prisma`, `apps/api/test/auth.e2e-spec.ts`, `apps/api/test/order-kitchen.e2e-spec.ts`
