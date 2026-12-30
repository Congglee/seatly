---
title: "Ranh giới web ↔ API trong Seatly: contracts, BFF, validation và lỗi"
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Ranh giới web ↔ API trong Seatly: contracts, BFF, validation và lỗi

> TL;DR: Browser chỉ gọi cùng origin tới Next.js BFF; BFF đọc cookie, gắn `Authorization: Bearer` rồi chuyển tiếp tới NestJS API. Hai phía dùng chung Zod schema trong `@seatly/shared`, còn API kiểm dữ liệu, tính tiền và trả lỗi; web chỉ map lỗi đó thành câu tiếng Việt cho người dùng.

Các mô tả hành vi bên dưới là **[Observed]** từ code và test. Phần suy ra từ code được đánh dấu **[Derived]**.

## 1. Luồng một request

```mermaid
flowchart LR
  UI["Browser / query"] --> HTTP["http.ts"]
  HTTP --> BFF["Next.js BFF Route Handler"]
  BFF --> GUARD["NestJS guard"]
  GUARD --> PIPE["ZodValidationPipe"]
  PIPE --> SVC["Controller → Service"]
  SVC --> SER["ZodSerializer + JsonSerialize"]
  SER --> HTTP
  PIPE -.->|"422"| ERR["HttpException / error factory"]
  SVC -.->|"4xx"| ERR
  ERR --> BFF
  BFF -->|"HttpError(status, payload)"| HTTP
  HTTP --> MSG["getApiErrorMessage"]
```

- Browser gọi `/api/**` cùng origin và không đọc hay ghi token trong JavaScript.
- `http.ts` gửi JSON hoặc `FormData`, nhận payload trần từ BFF, và ném `HttpError` khi response không `ok`.
- BFF chuyển tiếp gần như nguyên trạng status và body JSON của API.
- API chạy guard xác thực/role, pipe validate, service, rồi serializer trước khi trả response.

## 2. Shared contracts trong `@seatly/shared`

`packages/shared` build bằng `tsc` ra `dist/`. Cả `apps/api` và `apps/web` khai báo dependency `workspace:*`; web bật `transpilePackages: ['@seatly/shared']`. Turborepo đặt `dependsOn: ["^build"]` nên shared phải build trước hai app.

Barrel `packages/shared/src/index.ts` re-export 15 module: accounts, audit, auth, cashier-shifts, checkout, limits, menu, orders, realtime, reconciliation, reports, service-requests, sessions, tables, uploads, cộng thêm `healthResponseSchema`.

Quy ước đặt tên (đa số schema theo mẫu, có ngoại lệ):

- Enum: thường là `xxxValues` (const array) → `xxxSchema = z.enum(...)` → `type Xxx`; một số enum khai báo inline hoặc không có mảng `xxxValues`.
- Body: `xxxBodySchema` kèm `.strict()` để từ chối field lạ.
- Query: `xxxQuerySchema`, `.strict()`, dùng `z.coerce` cho số đi từ query string.
- Response: thường là `xxxResSchema`; một số schema lẻ như `orderItemSchema`, `billItemSchema`, `paymentQrSchema`, `kitchenStatsSchema` không có hậu tố `Res`. API bọc schema bằng `createZodDto(...)` và re-export model từ shared.

Shared không có service hay xử lý nghiệp vụ; nó chỉ chứa contract, hằng số (`DEFAULT_RESTAURANT_LIMITS`, `REPORT_TIME_ZONE`, `MAX_VND_AMOUNT`, tên event realtime) và validation schema, kể cả vài ràng buộc bằng `.refine()` như `billVersion` bắt buộc khi `APPLY`, `itemIds` xor `batchId`, hay `from <= to`. Shared không có registry mã lỗi, tên cookie hay timeout dùng chung, nên chuỗi `Error.*` được ghép bằng literal ở API và map lỗi của web; hai phía có thể lệch nhau **[Derived]**. Xem thêm [tổ chức packages](./architecture-monorepo-packages.md) và [bản đồ workspace](./architecture-workspace-map.md).

## 3. Validation và serialization ở API

Trong `app.module.ts`, global providers gồm `CustomZodValidationPipe`, `ZodSerializerInterceptor`, `JsonSerializeInterceptor`, `HttpExceptionFilter` và `ThrottlerBehindProxyGuard`. Pino ghi log request; throttler giới hạn 60 request/phút và 200 request/2 phút.

`SharedModule` đăng ký thêm hai `APP_GUARD` là `AuthenticationGuard` và `RolesGuard`: mặc định mọi route cần Bearer, còn `@IsPublic()` là opt-out.

- Pipe dùng `createZodValidationPipe` và ném `UnprocessableEntityException` với mảng issue `{ ...issue, path: issue.path.join('.') }`. Body lỗi 422 vì vậy có dạng Nest `{ statusCode: 422, message: [{ code, path, message }], error }` **[Derived]**.
- Hầu hết handler gắn `@ZodSerializerDto(...)`; riêng webhook SePay không gắn serializer. `JsonSerializeInterceptor` chạy `JSON.parse(JSON.stringify(data))` trước serializer để `Date` thành chuỗi ISO khớp schema. Lỗi serialize (`ZodSerializationException`) được log trong `HttpExceptionFilter`.
- API trả payload trần, không có envelope `{ data, statusCode }`. `TransformInterceptor`, `LoggingInterceptor` và `CatchEverythingFilter` tồn tại trong code nhưng không được đăng ký; exception không phải `HttpException` rơi về xử lý mặc định của Nest (500) **[Derived]**.
- Lỗi domain nằm trong các file `*.error.ts` theo module, tạo exception bằng `new XxxException('Error.Code')`. Riêng `limits.error.ts` trả `{ code: 'Error.TableLimitExceeded', message: 'Đã đạt hạn mức ...' }` với message tiếng Việt.
- `main.ts` bật `helmet({ contentSecurityPolicy: false })`, `trust proxy` là `loopback`, `enableCors({ origin: true })`, `rawBody: true` cho SePay, và Swagger ở `/docs`.

Chi tiết mẫu chung nằm ở [validation và serialization NestJS](../nestjs/pattern-nestjs-validation-and-serialization.md) và [lỗi, logging NestJS](../nestjs/pattern-nestjs-errors-and-logging.md).

## 4. Error contract và cách web map lỗi

Đường đi phổ biến: backend ném `HttpException('Error.X', status)` → body `{ statusCode, message: 'Error.X', error }` → BFF giữ nguyên payload và status → `http.ts` ném `HttpError(status, payload)` → UI gọi `getApiErrorMessage(error)`.

| Nhóm lỗi | Dạng message | Cách map trên web |
| --- | --- | --- |
| Mã nghiệp vụ có trong map | `Error.X` | Tra `API_ERROR_MESSAGES[message]` |
| Lỗi validation hoặc limits | Message custom tiếng Việt; message mặc định tiếng Anh của Zod | Tiếng Việt khớp `VIETNAMESE_PATTERN` thì giữ nguyên; còn lại rơi về fallback 422 |
| Lỗi do BFF tạo | Tiếng Anh (`Session expired.`, `Invalid request body.`, ...) | Phần lớn có key riêng; một số chưa có key nên rơi về fallback theo status |
| Mã `Error.*` lạ | `Error.X` không có trong map | Trả `null`, rơi về fallback theo status |
| Mất kết nối | `HttpError(0, ...)` hoặc BFF trả 503 | Câu "Không thể kết nối máy chủ..." |

- Fallback theo status: `0` và `>= 500` là lỗi kết nối, sau đó lần lượt `401`, `403`, `404`, `413`, `422`, `429`, cuối cùng là câu lỗi chung.
- Với 422, `getPayloadMessage` duyệt mảng `message` và lấy message đầu tiên tìm được; `path` bị bỏ nên form không highlight được đúng field **[Observed]**.
- Lỗi mạng ở `http.ts`: `fetch` throw sẽ thành `HttpError(0, { message: 'Không thể kết nối máy chủ. Vui lòng thử lại.' })`. BFF không gọi được backend thì trả 503 với message tiếng Anh và map về cùng câu.
- Một số message BFF chưa có key trong `API_ERROR_MESSAGES`: `Invalid login request body.`, `Unable to load account profile.`, `Missing refresh token.`, `Backend request failed.`, `Unable to refresh session.`, `Guest session endpoint has been replaced. Please rescan the table QR code.`. Chúng rơi về fallback theo status, ví dụ 400 thành câu lỗi chung và 502 thành câu lỗi kết nối **[Derived]**.
- Vài mã thiếu key map vẫn hiển thị đúng nhờ message tiếng Việt (ví dụ `Error.TableLimitExceeded`, `Error.MenuItemLimitExceeded`). Ngược lại `Error.MailNotConfigured` và `Error.MailSendFailed` không có key, là lỗi 5xx nên rơi về câu "Không thể kết nối máy chủ", lệch nghĩa **[Derived]**.

## 5. BFF Route Handlers và timeout

Dưới `apps/web/src/app/api` có 65 file `route.ts`:

- 56 route dùng helper chuyển tiếp (`forwardStaffRequest`, `forwardGuestTabRequest`, `forwardGuestTabEntry`).
- 5 route legacy trả `410`.
- 4 route không dùng helper, gọi `fetchBackend` trực tiếp: login, logout, refresh-token và xem trước bàn cho khách.
- Riêng `auth/me` gọi trực tiếp cho `GET` và dùng helper cho `PATCH`.

| Helper | Dùng cho | Việc chính |
| --- | --- | --- |
| `forwardStaffRequest` | Route nhân viên | Đọc cookie access/refresh, gắn Bearer, chuyển body JSON hoặc `FormData` |
| `forwardGuestTabRequest` | Route tab của khách | Đọc cookie `tabId` và token, gắn Bearer guest token |
| `forwardGuestTabEntry` | Tạo hoặc join tab | Gọi backend, bóc token guest khỏi JSON, set cookie `HttpOnly` |
| `parseJsonBody` | Route có body JSON | Parse JSON từ request |

- `forwardStaffRequest`: khi thiếu access hoặc backend trả 401, nếu có refresh cookie thì trả 401 kèm response header `x-seatly-auth-refresh: 1`; nếu không có refresh cookie thì trả 401 `Session expired.` và xóa cookie auth. Lỗi khi gọi backend trả 503; helper không timeout và không chuyển `Set-Cookie`.
- `forwardGuestTabRequest`: thiếu cookie trả 401 `Guest tab not found.`. BFF xóa cookie guest khi backend trả 401 token lỗi hoặc 404 tab/session không còn. Lỗi khi gọi backend trả 503.
- `forwardGuestTabEntry`: bóc `guestSessionToken` và `guestSessionTokenExpiresAt` khỏi JSON rồi set cookie; thiếu `tab.id` hoặc token trả 502. Đây là nơi duy nhất strip token guest.
- `parseJsonBody`: JSON hỏng trả 400 `Invalid request body.`. `toNextResponse` đọc JSON của backend; body không phải JSON thì trả `{ message: 'Backend request failed.' }` và không chuyển tiếp `Set-Cookie` **[Observed]**.
- Upload ảnh: route `/api/uploads/images` parse `FormData` rồi chuyển tiếp; backend dùng `FileInterceptor` giới hạn `MAX_IMAGE_SIZE = 4MB` và trả 413 khi vượt.
- Không có route BFF cho webhook SePay. Backend tự phơi 3 path `@IsPublic()` (`/webhooks/sepay`, `/sepay/webhook`, `/payments/sepay/webhook`) và cần `rawBody`; xem [đối soát SePay](./architecture-sepay-reconciliation.md).
- Timeout: chỉ có `AUTH_BACKEND_TIMEOUT_MS = 15_000` trong `lib/auth/server.ts`, dùng cho refresh/logout và một số lời gọi auth. Toàn bộ 56 route nghiệp vụ cùng `auth/login`, `auth/me`, xem trước bàn không truyền timeout, nên request có thể treo tới khi hạ tầng đóng kết nối **[Derived]**. Status `408` chỉ xuất hiện ở client khi refresh quá hạn, không đến từ BFF.

## 6. Dữ liệu đi qua boundary

- Server là nguồn sự thật. Không schema request nào nhận `restaurantId`; controller lấy `restaurantId` từ JWT qua `@ActiveUser('restaurantId')`. Request chỉ mang ý định như `menuItemId`, `quantity`, `note`, `optionIds`, `idempotencyKey`; giá và tiền hóa đơn do server tính.
- Checkout gửi `method`, `billVersion`, `amountReceivedVnd`, `reconciliationNote`; xem [checkout và quyết toán](./architecture-checkout-and-settlement.md).
- Kiểu dữ liệu: id là UUID, thời gian dùng `z.iso.datetime()`, tiền dùng hậu tố `Vnd`. Request amount bị chặn trần: `amountReceivedVnd` (checkout) và tiền mặt ca dùng `MAX_VND_AMOUNT`, còn `priceVnd` chặn `100_000_000`. Response amount chỉ ràng buộc `z.number().int()`. Báo cáo dùng ngày `YYYY-MM-DD` cùng `timeZone` literal `Asia/Ho_Chi_Minh`.
- Ngoại lệ đáng chú ý: `paymentReviewItem.amountVnd` và `reconciliationLedgerItem.amountVnd` là chuỗi chữ số (`z.string().regex(/^\d+$/)`), khác kiểu số của các amount khác.
- Phân trang: payment-reviews (`checkout.ts`) và reconciliation ledger (`reconciliation.ts`) dùng cursor kèm `limit` 1–50, mặc định 20, trả `nextCursor`. `listCashierShiftsQuerySchema` có `limit` 1–50, mặc định 20 nhưng không có cursor. Audit có `limit` 1–100, mặc định 50, lọc thêm theo `entityType`/`entityId`. Orders lọc theo `view`, `sessionId`, `tableId`, `from`, `to`.
- Response API là payload trần. Chỉ có `MessageResSchema` dạng `{ message }`. Riêng BFF auth tự bọc `{ data: profile, message }` hoặc `{ data }`, đó là envelope của BFF.

## 7. Khách và nhân viên

Nhân viên giữ cookie access/refresh và BFF gắn Bearer khi gọi API. Khách giữ cookie `tabId` và token, BFF gắn Bearer guest token; `GuestSessionGuard` so `tabId` trong token với path. Khi token hoặc tab không còn hợp lệ, BFF xóa cookie guest. Chi tiết cookie, refresh và role nằm ở [cơ chế xác thực](./architecture-authentication.md). Client gọi endpoint qua các file `apis/*.api.ts`; `http.ts` không đọc/ghi token, chỉ gửi cookie same-origin (`credentials: 'same-origin'`, `cache: 'no-store'`). Với 401 kèm `x-seatly-auth-refresh: 1`, client refresh rồi thử lại một lần.

## 8. Test và khoảng trống

API có 10 file e2e phủ validation 422 và mã lỗi/status (ví dụ `checkout.e2e-spec.ts`, `order-kitchen.e2e-spec.ts`, `reports.e2e-spec.ts`, `auth.e2e-spec.ts`, `guardrails.e2e-spec.ts`). Chưa có test cho lỗi serializer, việc strip field ngoài schema, pipe/filter đơn vị, BFF route, `getApiErrorMessage` hay `http.ts` **[Observed]**. Phía web hiện chỉ có `apps/web/tests/order-realtime-connection.test.mjs`, không kiểm tra ranh giới này.

Các khoảng trống ưu tiên:

1. Route nghiệp vụ BFF không có timeout nên có thể giữ request vô hạn.
2. Mã lỗi không có nguồn sự thật chung; thiếu map cho vài mã `Error.*` và vài message BFF; tồn tại hai shape lỗi (`Error.*` và `{ code, message }` tiếng Việt).
3. `TransformInterceptor`, `CatchEverythingFilter`, `LoggingInterceptor` là code chết; exception ngoài `HttpException` không được chuẩn hóa.
4. Lỗi 422 chỉ hiện issue đầu tiên và mất `path`; `toNextResponse` làm mất body không phải JSON và không chuyển `Set-Cookie`.
5. API mở CORS `origin: true`; web chưa có test cho BFF và mapping lỗi.

## Nguồn đối chiếu

- Shared: `packages/shared/package.json`, `packages/shared/src/index.ts`, `packages/shared/src/{orders,checkout,reports,audit,auth,limits,menu,reconciliation,cashier-shifts}.ts`, `turbo.json`, `apps/web/next.config.ts`
- API: `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/shared/shared.module.ts`, `apps/api/src/shared/error.ts`, `apps/api/src/shared/pipes/custom-zod-validation.pipe.ts`, `apps/api/src/shared/interceptors/*`, `apps/api/src/shared/filters/*`, `apps/api/src/routes/*/*.error.ts`, `apps/api/src/routes/*/*.controller.ts`, `apps/api/src/routes/uploads/uploads.model.ts`, `apps/api/src/routes/sepay/sepay.controller.ts`, `apps/api/src/shared/guards/guest-session.guard.ts`
- Web: `apps/web/src/lib/http.ts`, `apps/web/src/lib/http-error.ts`, `apps/web/src/lib/utils/api-error.ts`, `apps/web/src/lib/auth/{backend-proxy,server,refresh-session}.ts`, `apps/web/src/lib/guest/{backend,cookies}.ts`, `apps/web/src/app/api/**/route.ts`, `apps/web/src/apis/*.api.ts`
- Test: `apps/api/test/*.e2e-spec.ts`, `apps/web/tests/order-realtime-connection.test.mjs`
