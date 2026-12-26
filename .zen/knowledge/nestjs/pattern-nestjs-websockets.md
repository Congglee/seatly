---
title: WebSocket gateway, room và adapter trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# WebSocket gateway, room và adapter trong NestJS

> TL;DR: Nest bọc Socket.IO thành gateway với `@WebSocketGateway`, `@SubscribeMessage`, `@WebSocketServer`. Chia kênh bằng namespace, gửi đúng người bằng room theo `userId` (không cần lưu socket id vào DB nếu chỉ một instance). Xác thực token trong Socket.IO middleware và luôn gọi `next()`. Chạy nhiều instance thì phải gắn Redis adapter.

## 1. Cài đặt và khai báo

- Cài `@nestjs/websockets` + `@nestjs/platform-socket.io` (kéo theo `socket.io`).
- Tạo module realtime, khai báo gateway trong `providers` và import module vào `AppModule`. Thiếu khai báo thì HTTP vẫn chạy nhưng client không kết nối được.
- Gateway không cần controller; service có thể được inject vào gateway để emit.

## 2. Gateway, namespace và sự kiện

```ts
@WebSocketGateway({ namespace: 'orders' })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server

  handleConnection(client: Socket) {}

  @SubscribeMessage('join-order')
  onJoinOrder(@ConnectedSocket() client: Socket, @MessageBody() data: { orderId: string }) {
    return { event: 'joined', data: { orderId: data.orderId } }
  }
}
```

- Không truyền `namespace` thì gateway chạy ở namespace gốc `/`; client phải connect đúng `host/orders` để nhận sự kiện.
- `@SubscribeMessage('event')` nhận sự kiện client; đọc payload bằng `@MessageBody()`, socket bằng `@ConnectedSocket()`.
- Gửi sự kiện: `server.emit(event, payload)` cho cả namespace, `server.to(room).emit(event, payload)` cho một room. Tên sự kiện phải khớp chính xác giữa server và client.
- Socket.IO là hai kênh emit/listen độc lập, không phải request/response; client chỉ nhận khi đăng ký đúng tên.
- `@WebSocketGateway(3003)` mở port riêng cho gateway nhưng khó quản lý khi nhiều gateway; nên dùng custom adapter.

## 3. Custom adapter và CORS

```ts
export class WebsocketAdapter extends IoAdapter {
  createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(envConfig.WS_PORT, {
      ...options,
      cors: { origin: envConfig.CORS_ORIGINS },
    })
  }
}

// main.ts: app.useWebSocketAdapter(new WebsocketAdapter(app))
```

- `IoAdapter` từ `@nestjs/platform-socket.io`; lấy port/CORS từ `envConfig`, không hard-code.
- Không dùng `origin: '*'` kèm credentials ở production.
- Đăng ký adapter sau khi tạo app; xoá port khỏi decorator gateway.

## 4. Lifecycle hook

| Hook                                           | Chạy khi             | Dùng cho                      |
| ---------------------------------------------- | -------------------- | ----------------------------- |
| `OnGatewayInit.afterInit(server)`              | Server khởi tạo xong | Gắn middleware, log khởi động |
| `OnGatewayConnection.handleConnection(client)` | Client kết nối       | Gán room, lưu trạng thái tạm  |
| `OnGatewayDisconnect.handleDisconnect(client)` | Client ngắt kết nối  | Dọn tài nguyên tạm            |

- Logic chung cho mọi kết nối nên đặt trong middleware của adapter thay vì lặp ở từng gateway.

## 5. Xác thực Socket.IO middleware

```ts
server.use((socket, next) => {
  const authorization = socket.handshake.headers.authorization
  if (!authorization) return next(new Error('Unauthorized'))

  this.tokenService
    .verifyAccessToken(authorization.split(' ')[1])
    .then((payload) => {
      socket.data.userId = payload.userId
      socket.join(`user-${payload.userId}`)
      next()
    })
    .catch((error) => next(error))
})
```

- **Luôn gọi `next()`** ở mọi nhánh; lỗi thì `next(new Error(...))` để từ chối handshake.
- Dùng arrow để giữ `this`; nhớ handle promise rejection.
- Header Node luôn lower-case (`authorization`); tránh token trên query string vì dễ lộ trong log.
- Từ Socket.IO v3, `server.use(...)` chỉ áp cho namespace gốc `/`. Namespace khác cần `server.of('/orders').use(...)` riêng hoặc đăng ký thêm `server.of(/.*/).use(...)`.
- Token lấy từ dependency do Nest quản lý (`app.get(TokenService)` trong adapter); không tự `new`.

## 6. Room hay lưu socket id trong DB?

**Room (khuyến nghị khi một instance):**

- Sau khi xác thực, cho socket vào room theo user: `await socket.join(\`user-${userId}\`)`.
- Gửi cho user: `server.to(\`user-${userId}\`).emit(event, payload)`.
- Mọi thiết bị của user đều nhận; socket tự rời room khi disconnect, không cần DB hay dọn record.
- Chỉ server cho join room; client không tự chọn room nên không nghe trộm được.

**Bảng socket id trong DB (chỉ khi emit từ tiến trình không giữ socket):**

- Lưu `socket.id`, `userId`; tạo khi connect, xoá trong `disconnect` có `try/catch`.
- Khi emit phải query danh sách socket id rồi gửi từng cái; dễ lệch khi crash và tốn query. Chỉ dùng khi thật cần.

## 7. Redis adapter cho nhiều instance

Room chỉ tồn tại trong bộ nhớ một tiến trình. Chạy cluster/nhiều container thì emit ở instance A không tới client nối vào instance B. Dùng `@socket.io/redis-adapter` + `redis`:

```ts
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
```

- Trong `main.ts`: `await adapter.connectToRedis()` **trước** `app.useWebSocketAdapter(adapter)`.
- Test bằng hai client cùng room ở hai tiến trình; emit và kiểm tra cả hai đều nhận.
- Lỗi emit realtime không nên làm hỏng response HTTP chính; client reconnect sẽ refetch trạng thái.

## 8. Checklist

- [ ] Gateway có trong module và module được import vào `AppModule`.
- [ ] Tên namespace/sự kiện thống nhất giữa server và client.
- [ ] Middleware gọi `next()` ở mọi nhánh; token sai bị từ chối sớm.
- [ ] Dùng room theo user thì không cần lưu socket id; nhiều instance phải có Redis adapter.
- [ ] `connectToRedis()` được `await` trước khi đăng ký adapter.
- [ ] CORS WebSocket không dùng `*` ở production.

## 9. Liên quan

- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)
- [Authentication](./pattern-nestjs-authentication.md)
