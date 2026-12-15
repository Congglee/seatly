---
title: Swagger, rate limit, Helmet và bảo mật HTTP trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Swagger, rate limit, Helmet và bảo mật HTTP trong NestJS

> TL;DR: Bật tài liệu OpenAPI bằng `@nestjs/swagger` và `cleanupOpenApiDoc` (với `nestjs-zod` v5). Giới hạn tần suất bằng `@nestjs/throttler` kèm `trust proxy` và custom `ThrottlerGuard`. Bật Helmet để thêm security header. Dùng Pino cho log production. Tất cả đăng ký trong `main.ts`/`AppModule` nên cần thứ tự rõ ràng và cấu hình theo môi trường.

## 1. Swagger / OpenAPI

```ts
const config = new DocumentBuilder()
  .setTitle('Seatly API')
  .setDescription('API cho Seatly')
  .setVersion('0.0.0')
  .addBearerAuth()
  .addApiKey({ name: 'authorization', type: 'apiKey' }, 'api-key')
  .build()

const document = SwaggerModule.createDocument(app, config)
SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document), {
  swaggerOptions: { persistAuthorization: true },
})
```

- Cài `@nestjs/swagger`. `SwaggerModule.setup('docs', app, document)` mở UI tại `/docs`; tham số đầu là path tài liệu.
- Với `nestjs-zod` v5, dùng `cleanupOpenApiDoc(document)` bọc document thay cho `patchNestjsSwagger()` cũ; nhờ đó schema tạo từ Zod hiện đầy đủ trong Swagger.
- `.addBearerAuth()` khai báo security scheme; endpoint chỉ hiện ổ khóa và gửi token khi có `@ApiBearerAuth()` (đặt ở controller hoặc method).
- `.addApiKey({ name: 'authorization', type: 'apiKey' }, 'api-key')`: tham số thứ hai là **tên scheme** dùng cho `@ApiSecurity('api-key')`, còn `name` là tên header. Nếu guard tách `header.split(' ')[1]` thì giá trị nhập trong Swagger phải có tiền tố đúng format, nếu không vẫn 401.
- `persistAuthorization: true` giữ token sau khi tải lại trang Swagger.
- Với DTO sinh từ `createZodDto`, cần đăng ký `cleanupOpenApiDoc` và chạy lại build để kiểm tra schema; thiếu bước này schema/example có thể trống.
- Ở production cân nhắc bật/tắt Swagger hoặc đặt sau xác thực nội bộ.

## 2. Rate limit với `@nestjs/throttler`

```ts
ThrottlerModule.forRoot({
  throttlers: [
    { name: 'short', ttl: 60_000, limit: 60 },
    { name: 'long', ttl: 120_000, limit: 200 },
  ],
})
```

- Cài `@nestjs/throttler`; `ttl` tính bằng **mili giây**, `limit` là số request tối đa trong một `ttl`.
- Nhiều throttler là các ngưỡng độc lập phải thỏa đồng thời, không cộng dồn.
- Gắn toàn cục bằng provider `{ provide: APP_GUARD, useClass: ThrottlerGuard }`; vượt ngưỡng Nest trả 429.
- Bỏ qua rate limit cho route/controller: `@SkipThrottle()`. Khi throttler có `name` riêng (không phải `default`), phải truyền đúng key: `@SkipThrottle({ short: true, long: true })`. Để bật lại một route trong controller đã skip: `@SkipThrottle({ short: false })`.
- **Sau reverse proxy**: đặt `app.set('trust proxy', 'loopback')` (chỉ tin proxy cùng máy; nếu proxy khác máy cần cấu hình dải IP/số hop khác) và override guard để lấy IP thật:

```ts
@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, any>): Promise<string> {
    return Promise.resolve(req.ips?.length ? req.ips[0] : req.ip)
  }
}
```

- Đổi URL không né được rate limit vì đếm theo IP; lưu ý nếu `trust proxy` cấu hình sai, client có thể giả `X-Forwarded-For` và vượt giới hạn.
- Rate limit trong NestJS chạy sau Nginx, phù hợp chống brute force đăng nhập; chống DDoS nên giới hạn thêm ở Nginx/Cloudflare hoặc tầng hạ tầng.

## 3. Helmet

```ts
app.use(helmet())
```

- Cài `helmet`, gọi trong `main.ts` trước `app.listen()`, thường sau `app.enableCors()`.
- Helmet thêm các HTTP security header (`X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`...), chặn clickjacking/iframe nhúng form giả.
- Là middleware Express; nếu dùng Fastify adapter phải dùng `@fastify/helmet` thay vì middleware Express.
- Nếu bật Swagger UI nội bộ và gặp lỗi CSP chặn asset, có thể tắt CSP riêng cho docs (`helmet({ contentSecurityPolicy: false })`) hoặc cấu hình CSP cho phép đường dẫn của Swagger; không tắt toàn bộ Helmet.

## 4. Logging và thứ tự thiết lập trong `main.ts`

Pino được trình bày chi tiết ở [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md). Tóm tắt thứ tự khởi động:

```ts
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })

  app.useLogger(app.get(Logger)) // nestjs-pino
  app.use(helmet())
  app.set('trust proxy', 'loopback')
  app.enableCors({ origin: true })

  const config = new DocumentBuilder().setTitle('API').setVersion('1.0').addBearerAuth().build()
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(SwaggerModule.createDocument(app, config)))

  await app.listen(envConfig.PORT)
}
```

- `bufferLogs: true` để log bootstrap không bị mất trước khi `useLogger` chạy.
- `trust proxy` chỉ bật đúng mức; bật `true` cho mọi nguồn là rủi ro giả IP.
- CORS production nên giới hạn theo danh sách origin thay vì `origin: true` (phản chiếu mọi origin).
- Không log body/header nhạy cảm; `logs/` phải nằm trong `.gitignore`.

## 5. Checklist

- [ ] Swagger dùng `cleanupOpenApiDoc(document)`; `@ApiBearerAuth`/`@ApiSecurity` khớp scheme đã khai báo.
- [ ] `ThrottlerGuard` đăng ký `APP_GUARD`; `trust proxy` + `getTracker` lấy đúng IP sau proxy.
- [ ] `@SkipThrottle` dùng đúng key nếu throttler có tên riêng.
- [ ] Helmet bật trước `listen`, không tắt toàn bộ vì Swagger.
- [ ] Pino có `bufferLogs` + `useLogger`; log file/giới hạn dữ liệu nhạy cảm.

## 6. Liên quan

- [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Testing và quality gate cho NestJS API](./guide-nestjs-testing-and-quality.md)
