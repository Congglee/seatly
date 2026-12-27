---
title: Realtime Socket.IO trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-27
---

# Realtime Socket.IO trong Next.js App Router

> TL;DR: Socket.IO client chỉ chạy trong Client Component, nên lấy token ngắn hạn từ BFF ngay trước khi connect, không tạo socket ở module scope lúc import. Quản lý kết nối bằng một manager/hook có cleanup đầy đủ: hủy listener đúng tham chiếu, disconnect khi unmount/logout, tự retry có backoff khi lỗi mạng và retry khi online/visible. Mỗi sự kiện realtime nên invalidate/refetch query liên quan hoặc cập nhật cache có kiểm soát; backend và handshake vẫn là nơi xác thực cuối cùng.

## 1. Token và handshake

- Không nhúng access token dài hạn vào client bundle hay `NEXT_PUBLIC_*`; không đọc cookie `HttpOnly` từ JS. Route Handler BFF (Seatly: `/api/realtime/token`, `/api/guest/realtime/token`) đọc session cookie và xin backend token ngắn hạn/đúng phạm vi, chỉ trả token đó cho client.
- Client gọi token endpoint ngay trước khi tạo socket và truyền vào `auth` của Socket.IO (`io(url, { auth: { token } })`). Backend gateway verify token, kiểm tra membership/tenant/session/tab và join room; hết hạn token thì đóng kết nối.
- Với guest, token gắn với phiên và tab thanh toán (`sessionId` + `tabId`, cookie `guestTabId` + `guestTabToken`); gateway cho socket vào các room `tab:{tabId}` và `session:{sessionId}`. Không dùng token của nhân viên hay token QR tĩnh.
- Tên sự kiện nên xuất phát từ package contract dùng chung (Seatly: `@seatly/shared`) thay vì gõ chuỗi rải rác; sai một ký tự sẽ im lặng không nhận event.

## 2. Vòng đời kết nối và lỗi thường gặp

Các lỗi hay gặp khi tích hợp Socket.IO vào Next.js:

- **Tạo socket ở top-level module**: `io(...)` tự connect ngay khi module được import, có thể lúc chưa đăng nhập (`token = null`/`"Bearer null"`) → handshake bị từ chối và socket không tự thử lại sau login. `autoConnect: false` chỉ hoãn connect, không tự cập nhật `auth` cũ; vẫn phải tạo socket sau khi có token.
- **Tạo lại/ngắt kết nối vô hạn**: đặt `socket` hoặc object không ổn định vào dependency array của `useEffect`, cleanup gọi `disconnect()` rồi effect tạo socket mới → loop. Chỉ phụ thuộc giá trị thật sự đổi (ví dụ `mode`, `enabled`), giữ callbacks trong `useRef`.
- **React Strict Mode** chạy effect hai lần ở dev: dùng connection manager/idempotent guard hoặc cleanup triệt để, không tắt Strict Mode để che lỗi.
- **Listener trùng lặp**: `socket.on('event', () => ...)` rồi cleanup `socket.off('event', handlerKhác)` sẽ không gỡ; mỗi event đến gọi API nhiều lần. Lưu cùng tham chiếu hàm hoặc `removeAllListeners()` khi bỏ cả socket; cẩn thận `removeAllListeners` không xóa listener của kết nối mới.
- **Logout để socket sống**: socket cũ vẫn nhận event bằng token cũ cho tới khi token hết hạn/đóng kết nối; khi logout phải disconnect và xóa state socket, khi đăng nhập lại tạo kết nối mới.

## 3. Quản lý kết nối bền vững

Seatly hiện dùng state machine ở `apps/web/src/lib/utils/order-realtime-connection.ts` (tham chiếu cho dự án khác):

- Trạng thái `'connecting' | 'connected' | 'disconnected'`; hàm `startOrderRealtimeConnection(options)` trả cleanup.
- Mỗi lần connect: gọi `getToken()`; nếu lỗi token và là lỗi không thể retry (`401/403/404/409` — tuỳ `getTokenErrorStatus`) thì gọi `onTerminalTokenError` và dừng; lỗi mạng/5xx thì hẹn retry.
- Tạo socket với `autoConnect: false` rồi tự gọi `connect()` sau khi gắn listener; chặn gọi chồng bằng cờ `isConnecting`/`socket`.
- Retry thủ công với backoff lũy tiến (ví dụ 1s → 2s → 4s… tối đa 30s); reset số lần thử khi `connect` thành công. Có thể dùng `reconnection: false` của Socket.IO client và tự điều phối để kiểm soát token/backoff/bảo vệ Strict Mode.
- Đăng ký retry khi trình duyệt `online` và `visibilitychange` (quay lại tab khi đang online) để kết nối lại sớm sau khi mất mạng/ngủ máy.
- Cleanup phải: đặt `disposed = true`, hủy timer retry, hủy subscriber online/visibility, gỡ listener, gọi `disconnect()`; handler kiểm tra `socket !== nextSocket`/`disposed` để bỏ qua event cũ.
- Sau khi reconnect thành công nên refetch/invalidate dữ liệu REST để bù event đã lỡ trong lúc mất kết nối; server không phát lại lịch sử event.

```ts
// Trong Client Component/hook
const callbacksRef = useRef({ onEvent, onConnect, onTerminalTokenError })
useEffect(() => {
  callbacksRef.current = { onEvent, onConnect, onTerminalTokenError }
})

useEffect(() => {
  if (!enabled) return
  return startOrderRealtimeConnection({
    getToken: () => api.getRealtimeToken(),
    createSocket: (token) => io(API_URL, { auth: { token }, transports: ['websocket'], autoConnect: false }),
    onStatusChange: setStatus,
    onEvent: (type, payload) => callbacksRef.current.onEvent?.(type, payload),
    onConnect: () => callbacksRef.current.onConnect?.(),
    // ... các event name từ shared contract
  })
}, [enabled, mode])
```

Không đưa object callback mới mỗi render vào dependency trực tiếp gây reconnect; dùng `useRef` cập nhật callback mới nhất.

## 4. Sự kiện → cập nhật UI

- Mỗi event map sang invalidate/refetch query cụ thể (`queryClient.invalidateQueries`), toast mô tả ngắn gọn hoặc cập nhật cache nếu chắc chắn payload đủ dữ liệu. Tránh refetch toàn bộ query client không liên quan.
- Nếu mutation phía client đã chủ động invalidate, socket listener không cần invalidate thêm cùng key; ngược lại nếu server là nguồn cập nhật chính (nhiều máy), socket là nơi duy nhất để tránh gọi API hai lần. Dù chọn cách nào, phải refetch khi reconnect để bù event lỡ.
- Với danh sách đang lọc theo thời gian/trạng thái, có thể bỏ qua event ngoài phạm vi để tránh request vô ích; logic này đặt trong handler, không lọc bằng cách bỏ listener.
- Toast/sự kiện đẩy vào component phải nằm trong Client Component và sau khi `Toaster` đã mount; nếu toast gọi ngay trong effect đầu tiên trước khi listener của Toaster đăng ký, có thể bị mất — trì hoãn một nhịp (`setTimeout(..., 0)`/`requestAnimationFrame`) nếu cần.

## 5. Thay đổi quyền, khóa tài khoản và token hết hạn

- Backend có thể phát sự kiện `refresh-token` khi role thay đổi hoặc `logout`/revoke khi tài khoản bị xóa/khóa; client nhận event thì gọi refresh phiên hoặc logout ngay, đồng thời disconnect socket cũ. Sự kiện kick không thay thế kiểm tra quyền ở backend: người dùng offline hoặc gọi API trực tiếp vẫn bị access token/guard chặn khi hết hạn.
- Token realtime hết hạn khi đang kết nối: server đóng socket; manager nhận `disconnect` và retry lấy token mới qua BFF. Nếu BFF trả `401` terminal (phiên hết) dừng retry và chuyển trang đăng nhập, tránh retry vô hạn.
- Khi role đổi, refresh token có thể thất bại `401/409`; dùng chung cơ chế `refreshStaffSession` ở [phiên đăng nhập](./pattern-nextjs-auth-session-refresh.md), không viết refresh riêng cho socket.
- Không import module dùng `socket.io-client` hoặc thư viện browser vào `middleware.ts`: `socket.io-client` dùng dynamic code evaluation, Edge Runtime có thể fail build (`Dynamic Code Evaluation ... not allowed`). Tách helper thuần cho middleware.

## 6. Hiện trạng Seatly (Observed)

- `apps/web/src/hooks/use-order-realtime.ts` là client hook nhận `mode: 'guest' | 'staff' | 'kitchen'`, `enabled`, callbacks; lưu callback trong `useRef`, gọi `startOrderRealtimeConnection` với token endpoint tương ứng (`/api/guest/realtime/token`, `/api/realtime/token`), `transports: ['websocket']`, `reconnection: false`, `forceNew: true`, `autoConnect: false`.
- Manager `apps/web/src/lib/utils/order-realtime-connection.ts` xử lý backoff, retry khi online/visibility, token lỗi terminal, map danh sách event lấy từ `@seatly/shared` (đơn, trạng thái món, yêu cầu phục vụ, thanh toán, đóng tab `bill_tab.closed`, đóng phiên `session.closed`, chuyển bàn, QR, settlement, đối soát, payment review). Sự kiện cấp tab/đơn/QR/settlement chỉ tới room tab liên quan; sự kiện phiên như `session.closed`/`session.table_moved`/`CALL_STAFF` phát cho phiên.
- Có unit test Node cho connection state machine tại `apps/web/tests/order-realtime-connection.test.mjs`; các màn hình guest menu/orders, kitchen, orders, tables, cashier-shifts và payment-reviews dùng hook để invalidate query/refetch và hiện thông báo/trạng thái kết nối.

## 7. Checklist

- [ ] Token lấy từ BFF ngay trước connect; không tạo socket ở module scope/top-level.
- [ ] Cleanup gỡ đúng listener, hủy timer/subscriber, disconnect; xử lý Strict Mode.
- [ ] Retry backoff + `online`/visibility; phân biệt lỗi mạng với token terminal.
- [ ] Reconnect xong refetch dữ liệu bù event lỡ; không trùng invalidation với mutation.
- [ ] Logout/khóa tài khoản/role đổi xử lý socket và phiên đúng; middleware không kéo browser libs.

## 8. Liên quan

- [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md)
- [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md)
- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
