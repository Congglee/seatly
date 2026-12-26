---
title: Phiên đăng nhập, refresh token và logout trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-26
---

# Phiên đăng nhập, refresh token và logout trong Next.js App Router

> TL;DR: Với BFF, nguồn phiên duy nhất ở browser là cookie `HttpOnly`; Server Component/middleware đọc cookie còn client không thấy token. Access token ngắn hạn, refresh token xoay vòng single-use lưu DB. Khi request gặp 401 mà còn refresh cookie, client dùng một cơ chế refresh singleflight (trong tab) + Web Lock (giữa các tab), retry request đúng một lần, còn conflict/xung đột xử lý hữu hạn rồi clear phiên. Logout phải thu hồi best-effort, xóa cookie, clear query cache và điều hướng; không lưu token song song ở `localStorage`.

## 1. Thiết kế ba lớp

| Thành phần                 | Giữ gì / làm gì                                                                      | Nguồn sự thật                                                    |
| -------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Browser (Client Component) | Chỉ profile hiển thị, gọi same-origin `/api/*`; không đọc/ghi token                  | Cookie `HttpOnly` do server set; không lưu `localStorage`        |
| Next.js server (BFF, SSR)  | Đọc cookie, forward `Bearer` sang API, set/xóa cookie trên `NextResponse`            | `apps/web/src/lib/auth/*`, `app/api/auth/*`                      |
| NestJS backend             | Cấp/verify access token, lưu hash refresh token, xoay vòng, kiểm tra role/membership | Database + secret; backend quyết định phiên còn hợp lệ hay không |

- Dùng cookie `HttpOnly`, `SameSite=Lax`, `Secure` ở production, `Path=/`, `expires` tính bằng ms. JWT `exp`/`iat` tính bằng giây, phải `* 1000` khi set cookie; thời điểm hết hạn thật do backend/token quyết định, cookie chỉ là phương tiện gửi/gắn hạn.
- Không lưu access/refresh token song song ở `localStorage`: hai nguồn dễ lệch (cookie bị xóa nhưng localStorage còn) và token đọc được bằng JS làm tăng rủi ro XSS. Nếu một backend bên thứ ba buộc bearer token client, phải ghi nhận đánh đổi riêng; Seatly không dùng cách này.

## 2. Đăng nhập

1. Form client validate bằng Zod/RHF, chặn submit lặp bằng `isPending`, gọi `POST /api/auth/login`.
2. Route Handler gọi backend, nhận cặp token, gọi thêm `/auth/me` nếu cần profile; chỉ trả `data: profile` (không trả token), set cookie trên `NextResponse`.
3. Client nhận profile, `queryClient.clear()` nếu trước đó còn cache phiên cũ, điều hướng tới `redirect` an toàn nếu có, ngược lại về trang chủ theo role. `router.refresh()` nếu cần render lại Server Component/layout đang dùng profile.
4. `400/422` validation map vào field; `401` sai thông tin hiện lỗi form; `403` membership/quán ngưng hiện thông điệp rõ ràng; `503` mất kết nối cho phép thử lại, không hiện “sai mật khẩu”.
5. Sau login không cần F5; nếu menu/header vẫn trạng thái cũ, sửa bằng cách đọc profile từ server/Context đã cập nhật hoặc `router.refresh()`, không thêm `localStorage` chỉ để đồng bộ UI.

## 3. Request khi access token hết hạn

Có hai hướng phổ biến:

- **Chủ động theo thời gian**: hẹn giờ trước khi token hết hạn (ví dụ còn dưới 1/3 tuổi thọ). Dễ gây nhiều timer, chạy ở mọi tab, lệch đồng hồ client, khó đồng bộ khi tab ngủ; nếu dùng phải đọc token mới bên trong callback mỗi lần, clear interval đúng cách và không gọi refresh đúp.
- **Phản ứng khi gặp 401**: Server/BFF trả tín hiệu khi access token hết hạn nhưng refresh token còn; client refresh rồi retry đúng một lần. Seatly dùng hướng này vì cookie `HttpOnly` không cho client đọc `exp`, và tránh một nguồn thời gian thứ hai ở client.

### Luồng phản ứng chuẩn ở Seatly (Observed)

1. Route Handler nghiệp vụ thấy thiếu access cookie hoặc backend trả `401`:
   - Nếu còn refresh cookie: trả `401` kèm header `x-seatly-auth-refresh: 1`, **không** tự gọi refresh.
   - Nếu không còn refresh cookie: trả `401` và xóa cookie xác thực.
2. `http.ts` nhận `401` có header trên: gọi `refreshStaffSession(initialGeneration)` — mọi request đồng thời dùng chung một promise trong tab (`singleflight`), sau đó retry request một lần với headers/body đã chuẩn bị.
3. `refreshStaffSession` chạy trong Web Lock `seatly-auth-refresh` (`navigator.locks`) để tuần tự hóa giữa các tab; nếu một refresh khác đã hoàn tất sau khi request bắt đầu (`authGeneration` đổi), bỏ qua refresh trùng.
4. `POST /api/auth/refresh-token` đọc refresh cookie và gọi backend:
   - Thiếu cookie hoặc backend `401/403`: trả `401` + xóa cookie.
   - Backend `409` (refresh token đã bị request khác xoay vòng): trả `409`, **giữ nguyên cookie** để không giành/xóa token mới của request thắng.
   - Lỗi mạng/timeout: trả `503`, giữ cookie để thử lại khi backend trở lại.
   - Thành công: set cả hai cookie mới, trả `{ accessTokenExpiresAt, refreshTokenExpiresAt }` (không trả token).
5. Client gặp `409`: thử lại refresh đúng một lần sau khoảng trễ ngắn (cookie lúc này có thể đã được tab/request khác cập nhật); nếu vẫn `409` thì coi phiên hết hạn, gọi logout local (`local: true`) để xóa cookie và phát sự kiện unauthorized.
6. Lỗi terminal `401/403` hoặc mạng/timeout sau khi hết retry: `http.ts` phát `seatly:unauthorized` (trừ endpoint auth để tránh vòng lặp); `AuthProvider` nhận event, `queryClient.clear()`, `router.replace('/login')`, `router.refresh()`.
7. Trang `/refresh-token?redirect=...` dùng cùng `refreshStaffSession` cho lần tải đầu khi middleware thấy thiếu access nhưng còn refresh cookie; thành công thì clear query cache, chuyển về redirect an toàn, `router.refresh()`; lỗi `401/403` về `/login`; lỗi tạm thời ở lại trang hiển thị lỗi và nút `Thử lại`/`Đăng nhập lại` thay vì tự chuyển hướng liên tục.

Vì sao cần các chi tiết trên: refresh token rotation single-use khiến hai request refresh đồng thời (nhiều tab, Strict Mode, chuyển trang) sẽ có một request dùng token cũ và bị `401`. Khóa + singleflight + `409` giữ cookie là cách tránh logout oan; timeout 20 giây cho refresh và 15–20 giây cho chờ lock tránh treo vô hạn.

## 4. Logout

- BFF logout đọc cookie, gọi backend revoke/thu hồi refresh token nếu có thể (nếu access hết hạn có thể refresh một lần rồi gọi logout), nhưng **luôn** xóa cookie trên response và trả thành công như `200`; logout local (`local: true`) bỏ qua backend và chỉ xóa cookie.
- Client sau logout: clear `queryClient` (tránh cache dữ liệu người dùng cũ), đóng/ngắt kết nối socket nếu có, điều hướng `/login`, `router.refresh()`. Nếu role/permission đổi, backend thu hồi được refresh token; access token JWT còn hạn có thể vẫn dùng được tới khi hết hạn nếu backend không kiểm tra trạng thái membership ở mỗi request — đó là giới hạn cần biết của stateless access token.
- Không viết logic logout theo kiểu gọi `router.push('/login')` khi cookie vẫn còn: middleware có thể thấy session và đẩy ngược về trang chủ. Xóa cookie trước hoặc dùng response của endpoint logout.
- Không dùng token/session trên URL (`/logout?accessToken=...`); token lên URL có thể lọt qua lịch sử trình duyệt, log, Referer. Trang trung gian chỉ nên nhận dữ liệu tối thiểu và không chứa credential.

## 5. Các cạm bẫy đã gặp trong tham khảo

- **Lệch thời gian client**: dùng `Math.round(now)` có thể coi token hết hạn sớm gần 1 giây; cookie `expires` có thể hết hạn muộn hơn `exp` vài trăm ms. Nếu so sánh ở client, phải tính biên an toàn rõ ràng hoặc tốt hơn hãy để backend trả 401 quyết định.
- **Đọc token một lần ngoài callback**: module/nav đọc `localStorage` lúc mount sẽ giữ giá trị cũ sau login/logout/refresh; nếu buộc dùng state client, cập nhật state trước khi `router.push` và cập nhật ở mọi nhánh logout.
- **Quên trạng thái sau login/logout**: menu/header không đổi cho tới khi F5 do chỉ đọc state lúc khởi động, không phải lỗi token. Gộp về một nguồn `role`/`profile` (undefined = chưa đăng nhập; các cờ khác suy ra) thay vì nhiều boolean rời.
- **Promise singleflight bị reject mà không reset**: các lần refresh sau nhận mãi promise lỗi cũ; luôn reset trong `finally`.
- **Strict Mode gọi effect hai lần**: double request logout/refresh ở dev; chặn bằng `useRef`/singleflight/idempotency, không tắt Strict Mode.
- **Redirect bị nuốt trong `try/catch`**: `redirect()`/`notFound()` ném lỗi nội bộ (`digest` chứa `NEXT_REDIRECT`/`NEXT_NOT_FOUND`); wrapper bắt lỗi API phải rethrow các lỗi này.
- **Query cache tồn tại giữa phiên**: sau logout/login tài khoản khác, cache TanStack Query cũ có thể lộ dữ liệu/role trước; `queryClient.clear()` khi logout hoặc đổi tài khoản.

## 6. Hiện trạng Seatly (Observed)

- Constants `AUTH_COOKIE_ACCESS`, `AUTH_COOKIE_REFRESH`, header `AUTH_REFRESH_REQUIRED_HEADER` ở `apps/web/src/constants/auth.ts`; helpers cookie ở `lib/auth/cookies.ts`; guard server ở `lib/auth/guards.ts`.
- `lib/auth/refresh-session.ts` chứa singleflight, Web Lock, timeout 20 giây cho request/chờ lock, retry `409` một lần, `local: true` cleanup khi terminal; `lib/http.ts` phát event và retry request một lần; `providers/auth-provider.tsx` nghe event để clear cache và đưa về `/login`.
- Trang `/refresh-token` (`app/(public)/(auth)/refresh-token`): `page.tsx` là Server Component async nhận `searchParams` Promise (`redirect`) rồi truyền xuống `refresh-token-handler.tsx` (Client Component, không dùng `useSearchParams`). Handler dùng `ref` chặn effect chạy đúp thời Strict Mode, gọi `refreshStaffSession`, hiển thị `Loader` toàn màn hình hoặc card lỗi có nút `Thử lại`/`Đăng nhập lại`.
- Backend: access JWT 15 phút, refresh token opaque lưu hash trong DB, xoay vòng atomic, TTL trượt 7 ngày theo [architecture-authentication.md](../architecture/architecture-authentication.md); mọi kiểm tra tenant/role nằm ở NestJS, BFF chỉ forward.

## 7. Liên quan

- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md)
- [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md)
- [Bảo mật, xác thực và phiên trong Seatly](../architecture/architecture-authentication.md)
- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
