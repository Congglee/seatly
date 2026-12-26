---
title: Swagger, rate limit, Helmet và bảo mật HTTP trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Swagger, rate limit, Helmet và bảo mật HTTP trong NestJS

> TL;DR: Bật tài liệu OpenAPI bằng `@nestjs/swagger` + `cleanupOpenApiDoc` (với `nestjs-zod` v5). Giới hạn tần suất bằng `@nestjs/throttler`, cấu hình `trust proxy` đúng và lấy IP thật trong guard. Bật Helmet trước `listen`, dùng Pino với `bufferLogs`, và giới hạn CORS theo origin thay vì mở cho mọi nguồn.

## 1. Swagger / OpenAPI

```ts
const config = new DocumentBuilder()
  .setTitle('Seatly API')
  .setVersion('0.0.0')
  .addBearerAuth()
  .addApiKey({ name: 'authorization', type: 'apiKey' }, 'api-key')
  .build()

const document = SwaggerModule.createDocument(app, config)
SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document), {
  swaggerOptions: { persistAuthorization: true },
})
```

- `SwaggerModule.setup('docs', app, document)` mở UI tại `/docs`.
- Với `nestjs-zod` v5, bọc `cleanupOpenApiDoc(document)` thay cho `patchNestjsSwagger()` cũ; thiếu bước này schema Zod có thể trống trên Swagger.
- `.addBearerAuth()` cần `@ApiBearerAuth()` ở controller/method để hiện ổ khóa và gửi token.
- `.addApiKey({ name: 'authorization', type: 'apiKey' }, 'api-key')`: tham số thứ hai là tên scheme dùng cho `@ApiSecurity('api-key')`; `name` là tên header. Nếu guard tách `header.split(' ')[1]`, giá trị nhập trên Swagger phải có đúng tiền tố.
- Production cân nhắc tắt Swagger hoặc đặt sau xác thực nội bộ.

## 2. Rate limit với `@nestjs/throttler`

```ts
ThrottlerModule.forRoot({
  throttlers: [
    { name: 'short', ttl: 60_000, limit: 60 },
    { name: 'long', ttl: 120_000, limit: 200 },
  ],
})
```

- Cài `@nestjs/throttler`; `ttl` tính bằng **mili giây**, `limit` là số request tối đa trong một `ttl`. Vượt ngưỡng trả 429.
- Nhiều throttler là các ngưỡng độc lập phải thỏa đồng thời, không cộng dồn.
- Gắn toàn cục bằng `{ provide: APP_GUARD, useClass: ThrottlerGuard }` (hoặc guard kế thừa để lấy IP thật).
- `@SkipThrottle()` bỏ qua rate limit; nếu throttler có `name` riêng phải truyền đúng key: `@SkipThrottle({ short: true, long: true })`. Bật lại một route: `@SkipThrottle({ short: false })`.
- Sau reverse proxy: đặt `app.set('trust proxy', 'loopback')` (chỉ tin proxy cùng máy; proxy khác máy cần cấu hình dải IP/hop cụ thể) và override guard:

```ts
@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    return Promise.resolve(req.ips?.length ? req.ips[0] : req.ip)
  }
}
```

- Đổi URL không né được rate limit vì đếm theo IP; nếu `trust proxy` cấu hình sai, client có thể giả `X-Forwarded-For` để vượt giới hạn.
- Rate limit tầng Nest phù hợp chống brute force; chống DDoS nên giới hạn thêm ở Nginx/Cloudflare/tầng hạ tầng.

## 3. Helmet

- Gọi `app.use(helmet())` trước `app.listen()`; Helmet thêm các security header như `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy` để giảm clickjacking.
- Là middleware Express; nếu dùng Fastify adapter phải dùng `@fastify/helmet`.
- Nếu Swagger UI bị CSP chặn asset: tắt CSP riêng cho docs (`helmet({ contentSecurityPolicy: false })`) hoặc cấu hình cho phép đường dẫn Swagger, không tắt toàn bộ Helmet.

## 4. Thứ tự thiết lập trong `main.ts`

```ts
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })

  app.useLogger(app.get(Logger)) // nestjs-pino
  app.use(helmet())
  app.set('trust proxy', 'loopback')
  app.enableCors({ origin: envConfig.CORS_ORIGINS })

  await app.listen(envConfig.PORT)
}
```

- `bufferLogs: true` giữ log bootstrap tới khi `useLogger(...)` chạy.
- `trust proxy` chỉ bật đúng mức; bật `true` cho mọi nguồn là rủi ro giả IP.
- CORS production nên giới hạn theo danh sách origin thay vì `origin: true` (phản chiếu mọi origin).
- Không log body/header nhạy cảm; thêm `logs/` vào `.gitignore`.

## 5. Checklist

- [ ] Swagger dùng `cleanupOpenApiDoc(document)`; `@ApiBearerAuth`/`@ApiSecurity` khớp scheme đã khai báo.
- [ ] `ThrottlerGuard` đăng ký `APP_GUARD`; `trust proxy` + `getTracker` lấy đúng IP sau proxy.
- [ ] `@SkipThrottle` dùng đúng key nếu throttler có tên riêng.
- [ ] Helmet bật trước `listen`; không tắt toàn bộ vì Swagger.
- [ ] Pino có `bufferLogs` + `useLogger`; không log dữ liệu nhạy cảm.

## 6. Liên quan

- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Testing và quality gate](./guide-nestjs-testing-and-quality.md)
