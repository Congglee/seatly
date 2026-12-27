---
title: Route Handlers và BFF trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-27
---

# Route Handlers và BFF trong Next.js App Router

> TL;DR: Route Handler là endpoint HTTP đặt tại `app/api/**/route.ts`, export function theo method (`GET`, `POST`, `PATCH`, `DELETE`…). Với Seatly, Route Handler đóng vai trò Backend-for-Frontend: nhận request same-origin từ browser, đọc cookie `HttpOnly`, gọi API nội bộ, chuẩn hóa status/error rồi trả response — tuyệt đối không trả token ra JSON. Backend vẫn là nơi xác thực, phân quyền và lọc tenant cuối cùng.

## 1. Vì sao dùng BFF

- Browser chỉ gọi cùng origin (`/api/...`) nên không cần cấu hình CORS phức tạp, cookie `SameSite=Lax` hoạt động tự nhiên và token không xuất hiện trong JS client.
- Route Handler giữ secret/URL nội bộ của backend, thêm timeout, gộp request, đổi envelope hoặc map lỗi kỹ thuật sang thông điệp ổn định.
- Route Handler **không phải** lớp phân quyền thay thế backend: kẻ tấn công có thể gọi thẳng API backend nếu public; mọi endpoint backend vẫn phải tự kiểm tra token, role và `restaurantId`/ownership.
- Chỉ dùng BFF cho dữ liệu thật sự cần cookie/secret. Dữ liệu public ít đổi có thể fetch ngay trong Server Component để giữ static/ISR (xem [rendering và caching](./concept-nextjs-rendering-and-caching.md)).

## 2. Khai báo và xử lý request

```ts
// app/api/items/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'

export const GET = async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params // Next.js 15: params là Promise
  // ... đọc cookie, gọi backend, trả NextResponse.json(...)
  return NextResponse.json({ data: { id } })
}

export const PATCH = async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 })
  }

  // Validate bằng schema dùng chung trước khi forward; lỗi trả 400/422 nhất quán.
  void body
  void context
  return NextResponse.json({ message: 'Not implemented.' }, { status: 501 })
}
```

Quy tắc:

- Không để route handler và `page.tsx` cùng cấp trong một folder (Next.js báo lỗi).
- `Next.js 14`: `params` đồng bộ (`{ params: { id: string } }`). `Next.js 15`: `params` là `Promise`, phải `await`. `cookies()`, `headers()` cũng chuyển sang async từ 15.
- Đọc body bằng `try/catch`: `request.json()` ném lỗi khi thiếu/sai JSON → trả `400`, không để rơi `500`.
- Với `multipart/form-data`, dùng `await request.formData()` và forward nguyên `FormData`; không tự set header `Content-Type` vì boundary do runtime sinh.
- Query string: lấy từ `request.nextUrl.searchParams`, validate kiểu/giới hạn trước khi ghép URL backend. Không nhận URL backend tùy ý từ client để tránh SSRF.
- `Response.json()`/`NextResponse.json(payload, { status, headers })` dùng cho JSON; nhớ trả đúng status thay vì luôn `200`.

## 3. Seatly BFF: luồng chuẩn

```text
Browser (same-origin /api/...)
  → Next.js Route Handler (đọc HttpOnly cookie, kiểm tra body)
    → NestJS API (Bearer token, tenant/role guard, xử lý nghiệp vụ)
      → Next.js map status/envelope
        → Browser (không thấy token backend)
```

- Helper chung như `forwardStaffRequest`/`forwardGuestTabRequest`/`forwardGuestTabEntry` nên gom một chỗ: lấy cookie access token, gắn `Authorization: Bearer …`, gọi `fetchBackend`, trả payload/status; entry tab dùng `forwardGuestTabEntry` để lưu cookie `guestTabId` + token mới.
- Nếu thiếu hoặc hết hạn access token nhưng vẫn còn refresh cookie: trả `401` kèm header đánh dấu cần refresh (Seatly dùng `x-seatly-auth-refresh: 1`); nếu không còn refresh cookie thì trả `401` thường và xóa cookie. **Không** để từng Route Handler tự gọi refresh token: nhiều request đồng thời sẽ rotate trùng nhau.
- Route auth đặc biệt (`/api/auth/login`, `/api/auth/refresh-token`, `/api/auth/logout`) xử lý cookie trực tiếp; xem [phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md).
- Guest tab có cookie riêng (`guestTabId` + `guestTabToken`); BFF gọi route tạo/join tab `/api/guest/tables/:token/tabs` và `/api/guest/tables/:token/tabs/:tabId/join`, lưu cookie bằng `forwardGuestTabEntry`; các route nghiệp vụ khác forward Bearer cho backend `/guest/tabs/:tabId/...` và **strip token khỏi response** trước khi trả browser. Cookie cũ (`guestSessionToken`/session-only) bị xóa và khách quét lại QR.
- Upload ảnh: nhận `FormData`, kiểm tra parse rồi forward nguyên form tới backend; không base64 hóa file.
- Timeout: `fetchBackend` có thể nhận `timeoutMs` để gắn `AbortSignal.timeout(ms)`; Seatly dùng 15 giây (`AUTH_BACKEND_TIMEOUT_MS`) cho một số lời gọi auth (refresh/logout), còn refresh phía client có timeout 20 giây để tránh treo vô hạn. Khi timeout/mất mạng trả `503` hoặc `408` có thông điệp tiếng Việt rõ ràng, không trả stack trace.

## 4. Chuẩn hóa response và lỗi

Thống nhất một quy ước envelope giữa backend, BFF và client (ví dụ `{ data }` cho thành công, `{ message, errors? }` cho lỗi). Bảng status tham chiếu:

| Status | Khi nào dùng                                           | Lưu ý                                                               |
| ------ | ------------------------------------------------------ | ------------------------------------------------------------------- |
| `400`  | Body/JSON/query sai định dạng ở tầng HTTP              | Không dùng cho lỗi nghiệp vụ đã validate ở schema                   |
| `401`  | Thiếu/hết hạn/invalid token                            | Nếu còn refresh cookie thì kèm header retry; xóa cookie khi hết hẳn |
| `403`  | Đã xác thực nhưng không đủ quyền / membership bị ngưng | Phân biệt với `401`; 403 không tự kích hoạt refresh                 |
| `404`  | Không tìm thấy resource trong tenant hiện tại          | Không lộ resource tenant khác (tránh `403` lộ sự tồn tại)           |
| `409`  | Xung đột trạng thái/refresh token bị xoay đồng thời    | Giữ cookie để client thử lại logic refresh một lần                  |
| `422`  | Validation schema thất bại (field-level)               | Trả danh sách lỗi field để form map vào `setError`                  |
| `502`  | Backend trả dữ liệu không parse được hoặc lỗi gateway  | Không leak chi tiết nội bộ                                          |
| `503`  | Không kết nối được backend / timeout tạm thời          | Có thể thử lại; không xóa session nếu lỗi mạng tạm thời             |
| `500`  | Lỗi không lường trước trong BFF                        | Log lại phía server, trả message chung                              |

- Client nên parse an toàn: thử `JSON.parse` — backend/proxy có thể trả HTML/empty body khi 502/503; nếu không parse được thì tạo payload lỗi mặc định thay vì crash.
- `HttpError` giữ `status` và payload để tầng UI map thông điệp; lỗi `422` gắn vào field, lỗi khác hiện toast/banner. Không hiển thị raw stack/error code cho người dùng cuối.

## 5. Cookie và bảo mật

- Cookie xác thực phải đặt `httpOnly: true`, `sameSite: 'lax'`, `secure: true` ở production, `path: '/'`, `expires` tính bằng mili giây (`exp` JWT là giây nên nhân `1000`). Ở localhost HTTP, Chrome/Firefox vẫn coi là secure context; test qua IP LAN HTTP sẽ không ghi cookie → tránh dùng LAN HTTP để test auth.
- Xóa cookie phải cùng `path`/`domain` đã set, đặt `maxAge: 0`/`expires: new Date(0)`. Xóa đúng cách trên chính `NextResponse` đang trả về.
- Không trả access/refresh token trong JSON, không đưa token lên URL/query, không lưu token trong `localStorage` song song với cookie. Nếu buộc phải dùng bearer token phía client bởi backend ngoài, cân nhắc rủi ro XSS và ghi rõ đánh đổi.
- Mutation chỉ dùng `POST`/`PUT`/`PATCH`/`DELETE`, không thực hiện qua `GET`; `SameSite=Lax` + same-origin giảm CSRF với cross-site form, nhưng vẫn kiểm tra `Origin` cho endpoint nhạy cảm nếu cần.
- `GET` Route Handler không cache theo mặc định ở Next.js 15; với dữ liệu người dùng, luôn đảm bảo `Cache-Control: private, no-store` hoặc không cache ở CDN. Không trả cùng response cache cho nhiều user.
- Route revalidate nội bộ nếu có phải yêu cầu session/secret; không để endpoint `GET /api/revalidate?tag=...` công khai.

## 6. Hiện trạng Seatly (Observed)

- `apps/web/src/app/api/**/route.ts` là lớp BFF cho auth, accounts, menu, tables, sessions, tabs thanh toán (`/api/sessions/:id/tabs`, `/api/tabs/:tabId/...`), guest tab (`/api/guest/tables/:token/tabs/...`), orders, kitchen, service requests, checkout/VietQR, cashier shifts, reconciliation, reports, audit, limits, uploads, realtime token. Hầu hết chỉ vài dòng gọi helper trong `apps/web/src/lib/auth/backend-proxy.ts` hoặc `apps/web/src/lib/guest/backend.ts`.
- `apps/web/src/lib/auth/server.ts` chứa `fetchBackend` (`cache: 'no-store'`, ghép base URL từ `NEXT_PUBLIC_API_URL`, timeout khi truyền `timeoutMs`); `apps/web/src/lib/http.ts` phía browser gọi same-origin, gắn JSON/FormData, xử lý `401` có header refresh và retry một lần.
- Upload ảnh đi qua `app/api/uploads/images/route.ts` → forward `FormData` sang backend `/uploads/images`; backend upload lên UploadThing và trả URL/key.
- `apps/web/src/config/environment.ts` validate `NODE_ENV`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL` bằng Zod lúc khởi động; thiếu biến sẽ fail sớm thay vì lỗi mơ hồ lúc runtime.

## 7. Checklist

- [ ] `params`/`cookies()` đã `await` đúng phiên bản Next.js.
- [ ] Body/query được validate; lỗi parse trả 400; lỗi schema trả 422 có field.
- [ ] Không trả token ra JSON; cookie đủ `HttpOnly`/`SameSite`/`Secure`/`path`/`expires`.
- [ ] `401` phân biệt trường hợp còn refresh cookie và hết phiên hẳn.
- [ ] Backend lỗi mạng/timeout trả 503/408 giữ cookie phù hợp, không rò chi tiết nội bộ.
- [ ] Route không cache dữ liệu người dùng; không mở endpoint revalidate công khai.

## 8. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md)
- [Bảo mật, xác thực và phiên trong Seatly](../architecture/architecture-authentication.md)
