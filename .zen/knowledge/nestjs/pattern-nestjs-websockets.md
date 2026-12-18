---
title: WebSocket gateway, room và adapter trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# WebSocket gateway, room và adapter trong NestJS

> TL;DR: Nest bọc Socket.IO thành gateway với decorator `@WebSocketGateway`, `@SubscribeMessage` và `@WebSocketServer`. Chia kênh bằng namespace, gửi đúng người bằng room theo user id (không lưu socket id vào DB nếu chỉ một instance). Khi chạy nhiều instance, gắn Redis adapter; xác thực token trong Socket.IO middleware và nhớ gọi `next()` ở mọi nhánh.

## 1. Cài đặt và khai báo

- Cài `@nestjs/websockets` và `@nestjs/platform-socket.io` (kéo theo `socket.io`).
- Tạo module cho realtime, khai báo gateway trong `providers` và import module vào `AppModule`. Thiếu khai báo thì HTTP server vẫn chạy nhưng client không kết nối được.
- Gateway không cần controller. Một gateway có thể được gắn lên service nghiệp vụ nếu service cần emit trực tiếp.

## 2. Gateway, namespace và sự kiện

```ts
@WebSocketGateway({ namespace: 'orders' })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server

  handleConnection(client: Socket) {
    // client.id
  }

  handleDisconnect(_client: Socket) {}

  @SubscribeMessage('join-order')
  onJoinOrder(@ConnectedSocket() client: Socket, @MessageBody() data: { orderId: string }) {
    return { event: 'joined', data: { orderId: data.orderId } }
  }
}
```

- `@WebSocketGateway()` mặc định chạy trên namespace gốc `/`; truyền `{ namespace: 'orders' }` để tách kênh. Client phải connect đúng URL `host/orders`, nếu không sẽ không nhận sự kiện.
- `@SubscribeMessage('event-name')` nhận sự kiện từ client; đọc payload bằng `@MessageBody()`, socket bằng `@ConnectedSocket()`.
- Gửi sự kiện: `@WebSocketServer() server: Server` (kiểu `Server` import từ `socket.io`); `server.emit(event, payload)` gửi cả namespace; `server.to(room).emit(event, payload)` gửi cho một room. Tên sự kiện phải khớp chính xác từng ký tự giữa hai phía.
- WebSocket không phải request/response: emit và listen là hai kênh độc lập. Client chỉ xử lý khi đăng ký đúng tên sự kiện.
- `@WebSocketGateway(3003)` mở port riêng cho từng gateway, nhưng lặp lại khi có nhiều gateway; nên dùng custom adapter (mục 3).

## 3. Custom adapter: port, CORS, middleware dùng chung

```ts
export class WebsocketAdapter extends IoAdapter {
  constructor(app: INestApplicationContext) {
    super(app)
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(envConfig.WS_PORT, {
      ...options,
      cors: { origin: envConfig.CORS_ORIGIN.split(',') },
    })
  }
}
```

- Kế thừa `IoAdapter` từ `@nestjs/platform-socket.io`, override `createIOServer(port, options): Server`, trả về `super.createIOServer(customPort, options)`.
- Lấy port/CORS từ `envConfig`, không hard-code. `cors: { origin: '*', credentials: true }` không nên dùng ở production; dùng danh sách origin cụ thể.
- Đăng ký trong `main.ts`: `app.useWebSocketAdapter(new WebsocketAdapter(app))` sau khi tạo app. Xoá port khỏi decorator gateway sau khi đã cấu hình tập trung.

## 4. Lifecycle hook

| Hook                                           | Chạy khi               | Dùng cho                         |
| ---------------------------------------------- | ---------------------- | -------------------------------- |
| `OnGatewayInit.afterInit(server)`              | Server khởi tạo xong   | Gắn middleware, log khởi động    |
| `OnGatewayConnection.handleConnection(client)` | Mỗi lần client kết nối | Gán room, lưu trạng thái tạm     |
| `OnGatewayDisconnect.handleDisconnect(client)` | Client ngắt kết nối    | Dọn tài nguyên tạm (room tự rời) |

- Dùng `implements` các interface trên. Logic chung cho mọi kết nối nên đặt trong middleware của adapter thay vì chép hook vào từng gateway.

## 5. Middleware Socket.IO và xác thực

Middleware Socket.IO có chữ ký `(socket, next)`; **phải luôn gọi `next()`** ở mọi nhánh:

```ts
server.use((socket, next) => {
  const authorization = socket.handshake.headers.authorization
  if (!authorization) return next(new Error('Unauthorized'))

  this.tokenService
    .verifyAccessToken(authorization.split(' ')[1])
    .then((payload) => {
      socket.data.userId = payload.userId
      socket.join(`userId-${payload.userId}`)
      next()
    })
    .catch((error) => next(error))
})
```

- Truyền method async trực tiếp vào `server.use(this.authMiddleware)` dễ gặp lỗi `unbound-method` (mất `this`) và lỗi kiểu promise trả về `void`; bọc arrow như trên để giữ `this` và bắt promise.
- Gặp lỗi thì `next(new Error(...))` để từ chối handshake; `return next(...)` để code phía sau không chạy tiếp.
- Chỉ cần lấy dependency trong adapter bằng `app.get(TokenService)` sau `super(app)`; instance vẫn do Nest quản lý.
- **Phạm vi namespace**: từ Socket.IO v3, `server.use(...)` chỉ áp cho namespace gốc `/`. Các namespace khác cần `server.of('/orders').use(...)` riêng hoặc `server.of(/.*/).use(...)`. Regex không phủ namespace gốc và không ghi đè middleware đã đăng ký trước; cách an toàn là đăng ký cả `server.use(...)` lẫn `server.of(/.*/).use(...)`.
- Header Node luôn được lower-case (`authorization`); token lấy từ `socket.handshake.headers.authorization`, không lấy từ query string nếu tránh token lộ trong log.

## 6. Socket id trong DB hay Room

**Room (khuyến nghị khi chạy một instance):**

- Sau khi xác thực, cho socket vào room theo user: `await socket.join('userId-' + userId)`.
- Khi cần gửi cho user: `server.to('userId-' + userId).emit(event, payload)`.
- Mọi thiết bị của cùng user nhận được sự kiện; socket tự rời room khi disconnect, không cần `leave`, không cần DB, không cần dọn record.
- Client không tự quyết định room; chỉ server cho join nên không thể nghe trộm room người khác.
- Room chỉ tồn tại trong bộ nhớ của tiến trình đang giữ kết nối.

**Bảng socket id trong DB (khi phải emit từ tiến trình không giữ socket):**

- Lưu `socket.id` (string), `userId`, quan hệ `User 1–n Websocket`; tạo record khi connect, xoá trong `socket.on('disconnect', async () => ...)` có `try/catch`.
- Khi emit: query các socket id của user rồi `server.to(id).emit(...)` từng cái.
- Nhược điểm: đồng bộ DB với kết nối dễ lệch khi crash, một vòng lặp mỗi sự kiện. Cân nhắc chỉ dùng khi thật cần.

## 7. Redis adapter cho nhiều instance

Room chỉ đúng khi một tiến trình. Chạy PM2 cluster hoặc nhiều container thì mỗi tiến trình giữ room riêng, emit ở tiến trình A không tới client nối vào tiến trình B. Redis adapter chia sẻ trạng thái:

```ts
export class WebsocketAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>

  async connectToRedis() {
    const pubClient = createClient({ url: envConfig.REDIS_URL })
    const subClient = pubClient.duplicate()
    await Promise.all([pubClient.connect(), subClient.connect()])
    this.adapterConstructor = createAdapter(pubClient, subClient)
  }

  createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, options)
    if (this.adapterConstructor) server.adapter(this.adapterConstructor)
    return server
  }
}
```

- Cài `@socket.io/redis-adapter` và `redis`.
- Trong `main.ts`, `await websocketAdapter.connectToRedis()` **trước** `app.useWebSocketAdapter(websocketAdapter)`. Quên gọi `server.adapter(...)` thì adapter không có tác dụng.
- Test đúng cách: chạy từ nhiều tiến trình, hai client cùng room ở hai tiến trình, emit và kiểm tra cả hai đều nhận.
- Log/emit lỗi khi gửi sự kiện realtime không nên làm hỏng response HTTP của request chính; client nối lại sẽ refetch trạng thái.

## 8. Checklist

- [ ] Gateway được khai báo trong module và module được import vào `AppModule`.
- [ ] Tên namespace, tên sự kiện thống nhất giữa server và client.
- [ ] Middleware gọi `next()` ở mọi nhánh; lỗi token bị từ chối sớm.
- [ ] Dùng room theo user thì không cần lưu socket id; cần nhiều instance thì cấu hình Redis adapter.
- [ ] `connectToRedis()` được `await` trước khi đăng ký adapter.
- [ ] CORS WebSocket không dùng `*` ở production.

## 9. Liên quan

- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Queue, cron job và cache](./pattern-nestjs-queues-cron-cache.md)
- [Authentication: JWT, refresh token, OAuth2, OTP và 2FA](./pattern-nestjs-authentication.md)
