---
title: Realtime sync và phạm vi sự kiện trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Realtime sync và phạm vi sự kiện trong Seatly

> TL;DR: Browser xin realtime JWT sống 5 phút qua BFF rồi mở Socket.IO tới NestJS gateway. Token quyết định room: khách vào `session:<id>` và `tab:<id>`, nhân viên vào `restaurant:<id>:staff`, bếp vào `:kitchen`, chủ quán vào thêm `:owner`. Server chỉ emit 14 event gọn theo room, không nhận event từ client. Hết hạn token, server đóng socket; client tự xin token mới, reconnect có backoff rồi refetch/invalidate REST để bù event bị lỡ. Chỉ màn bếp khóa thao tác khi mất kết nối hoặc chưa đồng bộ xong.

Thuật ngữ: BFF là route handler Next.js chạy phía server, giữ cookie `HttpOnly` và gọi API; room là nhóm socket Socket.IO cùng nhận event; lỗi token terminal (`401/403/404/409`) là lỗi cấp token mà lớp kết nối realtime không hẹn thử lại.

Hành vi dưới đây là **[Observed]** từ code và test hiện tại, trừ chỗ ghi **[Derived]** hoặc **[Unknown]**. Phần cấp token dựa trên cùng cơ chế với [xác thực web app](./architecture-authentication.md).

## 1. Luồng tổng quát

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as Next.js BFF
  participant G as Socket.IO gateway
  participant A as NestJS API
  B->>F: POST xin token kèm cookie HttpOnly
  F->>A: Gọi route cấp token bằng Bearer
  A-->>F: Realtime JWT 5 phút
  F-->>B: Token + expiresAt
  B->>G: Handshake auth.token
  G-->>B: Join room theo claims
  A->>G: Emit event theo room
  G-->>B: Event, client invalidate/refetch REST
  Note over B,G: Hết hạn 5 phút, server disconnect
  B->>F: Xin token mới rồi reconnect
```

## 2. Cấp realtime token

| Loại | Route và điều kiện | Claims / hạn |
| --- | --- | --- |
| Staff | `POST /realtime/token`, chỉ `OWNER`, `EMPLOYEE`, `KITCHEN`; service đọc membership theo `membershipId` và đòi khớp `userId`, `restaurantId`, `role`, status `ACTIVE`, quán `ACTIVE` | `role`, `restaurantId`, `membershipId`, `scope: 'realtime'`, `uuid`; 300 giây |
| Guest | `POST /guest/tabs/:tabId/realtime-token`, `GuestSessionGuard` đòi `guest_session` hợp lệ và `payload.tabId === params.tabId`; service đòi tab tồn tại, quán `ACTIVE`, session và tab cùng `OPEN` | `role: 'GUEST'`, `restaurantId`, `sessionId`, `tabId`, `scope: 'realtime'`, `uuid`; 300 giây |

- Staff gọi qua BFF `POST /api/realtime/token`; BFF gắn access cookie rồi forward. Nếu access thiếu hoặc hết hạn, BFF trả `401` kèm header refresh khi còn refresh cookie; `http.ts` refresh đúng một lần rồi gửi lại request. Thiếu hẳn refresh cookie thì BFF xóa cookie auth (chi tiết ở [refresh phiên Next.js](../nextjs/pattern-nextjs-auth-session-refresh.md) và [Route Handlers/BFF](../nextjs/pattern-nextjs-route-handlers-and-bff.md)). Lỗi BFF không tới được backend trả `503`. [Observed]
- Token staff bị từ chối `403 Error.InactiveMembership` khi membership thiếu, lệch hoặc không `ACTIVE`, và `403 Error.RestaurantSuspended` khi quán không `ACTIVE` (realtime.service.ts:15-53). Token khách bị từ chối `404 Error.BillTabNotFound`, `403 Error.RestaurantSuspended`, `409 Error.SessionClosed` hoặc `409 Error.BillTabClosed` (sessions.service.ts:178-186, 392-412). [Observed]
- BFF khách `POST /api/guest/realtime/token` đọc cookie tab + guest token; thiếu cookie trả `401` và xóa cookie cũ, backend không tới được trả `503`. BFF chỉ xóa cookie guest khi gặp `404` với `Error.SessionNotFound`/`Error.BillTabNotFound` hoặc `401` với token guest thiếu hoặc không hợp lệ; gặp `409` do tab đã đóng thì giữ nguyên cookie (lib/guest/backend.ts:19-64). [Observed]
- Realtime JWT ký HS256 bằng secret `sha256(ACCESS_TOKEN_SECRET + ':realtime')` dạng hex. `signRealtimeToken` trả `{ token, expiresAt }`; bước verify kiểm thêm `scope === 'realtime'` và `exp` là số rồi trả payload (token.service.ts:41-76). Access token staff sống 15 phút, `guest_session` sống 24 giờ với secret riêng; ba loại token không dùng chéo được [Observed/Derived].

## 3. Gateway, room và phạm vi event

- Gateway (`@WebSocketGateway`) dùng namespace mặc định `/`, chung HTTP port, CORS `origin: true` và `credentials: true`. Middleware handshake chỉ đọc `socket.handshake.auth?.token`, không đọc header hay query; verify thành công thì gắn payload vào `socket.data.realtime`, token thiếu/sai trả `Unauthorized` (realtime.gateway.ts:37-70; mẫu gateway ở [pattern NestJS WebSockets](../nestjs/pattern-nestjs-websockets.md)). [Observed]
- `handleConnection` đòi `payload.exp`, tính thời gian còn lại và hẹn `client.disconnect(true)` đúng mốc hết hạn; clear timer khi socket đóng (realtime.gateway.ts:72-92). Room chỉ join từ claims trong token; client không gửi room và gateway không có `@SubscribeMessage` hay handler nào khác từ client (realtime.gateway.ts:94-116). [Observed]
- Server không query DB lại theo handshake hay theo event. Đổi role, membership hoặc trạng thái quán chỉ có hiệu lực ở lần cấp token kế tiếp (tối đa 5 phút); server cũng không chủ động đóng socket khi tab hoặc session đóng, socket cũ giữ room tới hết `exp` **[Derived]**.
- Mọi lời gọi emit bọc `try/catch`; `server` chưa khởi tạo thì bỏ qua, còn lỗi emit chỉ ghi cảnh báo để không làm hỏng nghiệp vụ (realtime.gateway.ts:265-275). [Observed]

Phần sau viết tắt `staff`/`kitchen`/`owner` cho `restaurant:<restaurantId>:*`, và `session`/`tab` cho `session:<sessionId>`/`tab:<tabId>`.

| Token | Room được join |
| --- | --- |
| `GUEST` | `session`, `tab` của chính tab xin token |
| `EMPLOYEE` | `staff` |
| `KITCHEN` | `kitchen` |
| `OWNER` | `staff`, `owner`, `kitchen` |

Ma trận 14 event (`packages/shared/src/realtime.ts:6-42`, emit ở realtime.gateway.ts:119-263):

| Event | Room nhận |
| --- | --- |
| `order.batch.created` | `kitchen`, `staff`, `tab` của batch |
| `order.item.status_changed` | `kitchen`, `staff`, `tab` của item |
| `order.items_moved` | `kitchen`, `staff`, `tab` nguồn, `tab` đích |
| `bill_tab.created`, `bill_tab.updated` | `staff`, `kitchen`, `tab` |
| `bill_tab.closed` | `staff`, `tab` (không gửi `kitchen`, không gửi `session`) |
| `service_request.created`, `service_request.updated` | `staff` cộng `tab` nếu có `tabId`, ngược lại `session` (không gửi `kitchen`) |
| `session.closed` | `staff`, `session`, `kitchen` |
| `session.table_moved` | `staff`, `kitchen`, `session` |
| `payment.confirmed` | `staff`, `tab` |
| `payment.qr.changed` | `staff`, `tab` |
| `payment.settlement.changed` | `staff`, `tab` |
| `payment.review.changed` | chỉ `owner` |

- Nơi phát: `orders.service` phát batch, item status, items moved, QR, settlement, confirmed, review, `bill_tab.closed`, `session.closed`; `checkout.service` phát QR, confirmed, closed, `session.closed`; `sepay.service` phát confirmed, QR, settlement, closed, `session.closed`, review; `sessions.service` phát `bill_tab.created/updated`, `session.table_moved`; `service-requests.service` phát `service_request.created/updated`. [Observed]
- Payload chính: event order có `sessionId`, `tabId` và `batchId`/`itemId` cùng trạng thái cũ–mới; `order.items_moved` có `itemIds`, `sourceTabId`, `targetTabId`; `service_request.*` có `requestId`, `type`, trạng thái; `payment.qr.changed` có `qrId`, `change`; `payment.settlement.changed` có `settlementStatus`, `orderingPaused`; `payment.review.changed` chỉ có `reviewId`; `payment.confirmed` thêm `method`, `amountDueVnd`, `amountReceivedVnd`, `reconciliation`. Các event khác chỉ gồm id, trạng thái/loại, timestamp và vài nhãn hiển thị như tên bàn, nhãn tab; không event nào chứa thông tin tài khoản ngân hàng hay dữ liệu thanh toán ngoài các trường trên. Schema Zod nằm trong `packages/shared` ([contracts dùng chung](./architecture-monorepo-packages.md)). [Observed]
- Vì vậy bếp không nhận `payment.*` (kể cả review), `service_request.*` hay `bill_tab.closed`, nhưng vẫn nhận `session.closed` và `session.table_moved`. Khách ở tab A không nhận event gửi riêng cho tab B cùng session; event gửi vào `session` (`session.closed`, `session.table_moved`, `service_request.*` không gắn tab) tới mọi tab trong session **[Derived]**.
- `bill_tab.created` chỉ emit khi nhân viên mở phiên/tạo tab, còn `bill_tab.updated` emit khi đổi tên tab; luồng khách tự tạo hoặc join tab không emit (sessions.service.ts:90-118, 188-297). [Observed]
- Trang `/manage/payment-reviews` chỉ cho `OWNER` ở guard phía server, còn hook dùng mode `staff`; token `OWNER` vẫn join thêm room `owner` nên nhận được `payment.review.changed` **[Derived]**.
- Event sinh ra từ các luồng nghiệp vụ cụ thể; xem [phiên bàn và tab](./architecture-table-sessions-and-tabs.md), [đơn hàng và bếp](./architecture-ordering-kitchen-service.md), [checkout và VietQR](./architecture-checkout-and-settlement.md).

## 4. Client web: kết nối, backoff và dừng retry

- `useOrderRealtime({ mode })` tạo `socket.io-client` nối trực tiếp `NEXT_PUBLIC_API_URL` (WebSocket không qua BFF) với `transports: ['websocket']`, `reconnection: false`, `forceNew: true`, `autoConnect: false`, `auth: { token }` (use-order-realtime.ts:161-170). Trạng thái hook chỉ có `connecting | connected | disconnected`, không có state `error` riêng; xem thêm [realtime Socket.IO phía Next.js](../nextjs/pattern-nextjs-realtime-socketio.md). [Observed]
- Trước **mỗi** lần tạo socket (kể cả sau khi server đóng vì hết hạn), `startOrderRealtimeConnection` gọi `getToken()` để lấy token mới (order-realtime-connection.ts:96-131). Không có cơ chế refresh token cho realtime; hết `exp` thì đóng rồi xin token mới. [Observed]
- Backoff `min(1000 * 2^min(attempt, 5), 30000)` ms → 1, 2, 4, 8, 16 rồi 30 giây; không jitter, không giới hạn số lần thử. `attempt` reset về 0 khi `connect` thành công hoặc khi retry trigger chạy (order-realtime-connection.ts:85-94, 140-144, 231-244). [Observed]
- `disconnect` hoặc `connect_error` (kể cả `io server disconnect` khi hết hạn) đều cleanup socket cũ bằng `removeAllListeners` + `disconnect` rồi hẹn retry (order-realtime-connection.ts:75-83, 133-147). [Observed]
- Retry trigger nghe `online` trên `window` và `visibilitychange` khi tab visible, `navigator.onLine`. Trigger hủy timer, reset `attempt` và chỉ nối ngay khi chưa có socket và không đang xin token (use-order-realtime.ts:114-131; order-realtime-connection.ts:231-244). [Observed]
- Unmount, `enabled = false` hoặc đổi `mode` sẽ dispose: hủy listener trigger, clear timer, gỡ listener và disconnect socket (order-realtime-connection.ts:250-260; use-order-realtime.ts:155-159). [Observed]

| Tình huống | Cách xử lý |
| --- | --- |
| `getToken()` lỗi mạng (`HttpError(0)`) hoặc status không phải `401/403/404/409` | Hẹn retry theo backoff, mỗi lần gọi lại token |
| `getToken()` trả `401`, `403`, `404`, `409` (lỗi token terminal) | Gọi `onTerminalTokenError`, không hẹn retry, trạng thái `disconnected` |
| Socket bắn `connect_error` hoặc `disconnect` | Cleanup socket cũ, hẹn retry với token mới |
| `online` / tab visible và online | Hủy timer, reset `attempt`; nối ngay nếu chưa có socket và không đang xin token |
| Unmount / `enabled = false` / đổi `mode` | Dừng hẳn, hủy timer và socket |

Status đọc từ `HttpError.status`; lỗi mạng được `http.ts` đổi thành `HttpError(0)` nên vẫn retry (order-realtime-connection.ts:55-64; http.ts:70-74). [Observed]

## 5. Đồng bộ sau connect: không replay event

- Gateway không lưu hay replay event, và Socket.IO dùng adapter in-memory mặc định (không cấu hình Redis adapter). Event phát lúc mất kết nối bị mất nên mỗi trang bù bằng REST khi `onConnect` chạy lại sau lần kết nối hoặc nối lại **[Derived]**.
- `onConnect` của từng trang:
  - Bếp: hủy query queue/stats đang chạy rồi refetch cả hai; `isSyncing` giữ khóa tới khi xong (kitchen-content.tsx:62-87).
  - Orders staff: hủy 4 nhóm query (orders, service request, bill, QR), refetch orders rồi invalidate 3 nhóm còn lại (orders-view.tsx:194-207).
  - Đơn khách: hủy 4 nhóm query (guest orders, tab, service request, QR), refetch orders + tab rồi invalidate service request + QR (orders-content.tsx:42-55).
  - Menu khách: refetch tab + menu (guest-menu-view.tsx:82-85).
  - Dialog bàn đang mở với bàn có phiên: invalidate bill, QR, tables, sessions, orders (edit-table.tsx:135-141).
  - Ca thu ngân: invalidate root (cashier-shifts-view.tsx:39-41).
  - Đối soát: invalidate review + reconciliation (payment-reviews-view.tsx:92-95).
- Event đến thường invalidate cả nhóm query của trang, bất kể loại event. Vài trang lọc theo loại: orders staff (toast service request, QR báo chuyển khoản, settlement, món `READY`), dialog bàn, ca thu ngân, đối soát. Bếp chỉ invalidate queue + stats và toast khi có `order.batch.created` (orders-view.tsx:264-310; kitchen-content.tsx:75-85). [Observed]

## 6. Khóa thao tác bếp và kết quả thanh toán của khách

- Chỉ màn bếp khóa thao tác theo `actionsLocked = realtimeStatus !== 'connected' || isSyncing || queueQuery.isError`. Khi khóa, UI chặn nhận/bắt đầu/báo xong, từ chối, chọn món và bulk. `KitchenConnectionAlert` hiện lúc `disconnected`, toolbar có badge trạng thái; lỗi token terminal hiện toast và refetch queue/stats nhưng vẫn khóa tới khi nối lại. Orders staff và đơn khách chỉ hiện trạng thái kết nối, không khóa (kitchen-content.tsx:88-94, 113, 152, 214, 300-331, 408). [Observed]
- Khách dùng chung `useOrderRealtime({ mode: 'guest' })`, bật khi đã có `tabDetail`, tab không lỗi và chưa có `paidResult`. Khi có kết quả đã thanh toán, `enabled = false` và socket đóng (orders-content.tsx:56-58; guest-menu-view.tsx:72-74). [Observed]
- `useGuestSessionOutcome` xử lý ba event:
  - `payment.confirmed` khớp `tabId` → lưu `confirmedEvent`, dựng kết quả `PAID` cục bộ từ payload, invalidate `guestQueryKeys.tab` + `paymentResult`;
  - `bill_tab.closed` khớp `tabId` hoặc `session.closed` khớp `sessionId` → đặt `closedByTab = true` và invalidate hai query trên;
  - query `paymentResult` chỉ bật khi tab lỗi đóng, `closedByTab` hoặc có `confirmedEvent`; khi có `paidResult`, view render `GuestPaymentSuccess` (use-guest-session-outcome.ts:26-92; orders-content.tsx:115-123). [Observed]
- Ở đơn khách, `onTerminalTokenError` (lỗi token terminal) gọi lại `syncAfterConnect` để refetch tab/orders và chốt trạng thái đóng (orders-content.tsx:69-71). [Observed]
- Tab/session đã đóng thì gọi token mới sẽ nhận `409` hoặc `404`; đây là lỗi terminal nên client không hẹn retry. `isClosedGuestTab` nhận diện `409` qua message `Error.SessionClosed`/`Error.BillTabClosed`. BFF không xóa cookie guest khi gặp `409`, nên cookie còn tới khi hết hạn hoặc tới lần BFF gặp `404`/`401` rồi xóa. [Observed/Derived]

## 7. Giới hạn và tradeoff

- **[Observed]** Phân quyền realtime trễ: socket không query DB lại nên đổi role/membership/quán hoặc đóng tab/session không đá socket cũ; thay đổi chỉ có hiệu lực ở lần cấp token kế tiếp, tối đa 5 phút.
- **[Derived]** Mỗi 5 phút server đóng socket do hết hạn; client thử lại sau ~1 giây (attempt đã reset khi connect trước), xin token mới và `onConnect` refetch/invalidate toàn bộ query của trang dù dữ liệu không đổi.
- **[Observed/Derived]** Chỉ dùng WebSocket, không có polling fallback nên proxy chặn WebSocket làm realtime ngừng hẳn. CORS gateway mở mọi origin (`origin: true`, `credentials: true`); bảo vệ dựa vào JWT trong `auth.token`, không đặt query string.
- **[Derived]** Retry vô hạn, không jitter nên nhiều client có thể reconnect cùng nhịp. Lỗi token terminal dừng timer nhưng trigger `online`/`visibilitychange` vẫn gọi lại `connect()`, nên khách ở tab đã đóng có thể phát sinh lời gọi token lặp lại khi quay lại tab hoặc tải lại trang. Tab ẩn lâu có thể bị browser throttle timer retry.
- **[Derived]** Mỗi trang/mount mở socket riêng (`forceNew`); nhiều browser tab kéo theo nhiều socket, token và refetch. Adapter in-memory không đồng bộ giữa nhiều instance API; scale ngang cần adapter dùng chung (ví dụ Redis). Sticky session chỉ cần nếu sau này bật HTTP long-polling.
- **[Unknown]** Proxy chặn WebSocket hoặc tab ẩn rất lâu chưa được kiểm chứng.

## 8. Test và khoảng trống

- API e2e:
  - `apps/api/test/order-kitchen.e2e-spec.ts` (740-904): cách ly tenant/room, token sai bị chặn, guest thiếu credential bị `401`; (1000-1027): server ngắt khi token hết hạn (`io server disconnect`) rồi nhận token mới; (1029-1071): từ chối cấp token khi membership inactive/đổi role/quán bị treo.
  - `apps/api/test/service-flow.e2e-spec.ts` (456-488, 579-616): batch tới bếp + khách, `payment.confirmed` và `session.closed` tới khách.
  - `apps/api/test/service-requests.e2e-spec.ts` (611-703): `created/updated` tới staff + session/room, bếp không nhận.
  - `apps/api/test/checkout.e2e-spec.ts` (974-1034): `payment.confirmed`, `session.closed` tới owner/khách/bếp, bếp không nhận payment; (1190-1216): QR `reported`; (1229-1275): đổi tài khoản nhận tiền làm QR cũ `invalidated` tới owner + khách.
- Web `apps/web/tests/order-realtime-connection.test.mjs` có 10 case: 3 test cấp/đổi token (retry 503 rồi dùng token mới; 401 terminal gọi `onTerminalTokenError`; reconnect token mới sau server disconnect), 1 test hủy retry khi stop, 4 test forward event (7 loại: service request, payment/session, QR, settlement/review), 2 test retry trigger (nối ngay và bỏ socket cũ; không mở socket trùng khi đang connected).
- API chưa test: `bill_tab.created/updated/closed`, `session.table_moved`, `order.items_moved`, `payment.settlement.changed`, `payment.review.changed`, cách ly hai tab cùng session qua socket, token realtime khi tab đã đóng, expiry token guest riêng.
- Web chưa test: hook React và invalidation, refetch `onConnect`, khóa thao tác bếp, outcome khách/`GuestPaymentSuccess`, binding thật của `online`/`visibilitychange` (test chỉ inject `subscribeRetry` giả), BFF routes và nhiều tab browser.

## 9. Nguồn đối chiếu

- API: `apps/api/src/routes/realtime/{realtime.controller,realtime.service,realtime.gateway}.ts`, `apps/api/src/shared/services/token.service.ts`, `apps/api/src/shared/constants/auth.constant.ts`, `apps/api/src/shared/guards/guest-session.guard.ts`.
- Emit và cấp token guest: `apps/api/src/routes/sessions/{guest.controller,sessions.service}.ts`, `apps/api/src/routes/orders/orders.service.ts`, `apps/api/src/routes/service-requests/service-requests.service.ts`, `apps/api/src/routes/checkout/checkout.service.ts`, `apps/api/src/routes/sepay/sepay.service.ts`, `packages/shared/src/realtime.ts`.
- Web: `apps/web/src/lib/utils/order-realtime-connection.ts`, `apps/web/src/hooks/{use-order-realtime,use-guest-session-outcome}.ts`, `apps/web/src/app/api/realtime/token/route.ts`, `apps/web/src/app/api/guest/realtime/token/route.ts`, `apps/web/src/lib/{http.ts,guest/backend.ts,guest/errors.ts}`, `apps/web/src/app/manage/orders/orders-view.tsx`, `apps/web/src/app/manage/kitchen/_components/kitchen-content.tsx`, `apps/web/src/app/guest/orders/_components/orders-content.tsx`, `apps/web/src/app/guest/menu/guest-menu-view.tsx`, `apps/web/src/app/manage/tables/_components/edit-table.tsx`, `apps/web/src/app/manage/cashier-shifts/cashier-shifts-view.tsx`, `apps/web/src/app/manage/payment-reviews/payment-reviews-view.tsx`.
- Test: các e2e nêu ở mục 8 và `apps/web/tests/order-realtime-connection.test.mjs`.
