---
title: Request lifecycle và các loại decorator trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Request lifecycle và các loại decorator trong NestJS

> TL;DR: Một request đi qua Middleware → Guard → Interceptor (trước) → Pipe → Controller → Service → Interceptor (sau) → Response; exception ở bất kỳ bước nào đi vào Exception Filter. Nắm thứ tự này để chọn đúng chỗ đặt logic: xác thực ở Guard, kiểm tra dữ liệu ở Pipe, biến đổi/log ở Interceptor, chuẩn hoá lỗi ở Filter.

## 1. Luồng tổng quát

```text
Request
  → Middleware (Express)
  → Guards (CanActivate)
  → Interceptors (trước controller)
  → Pipes (validate / transform input)
  → Controller → Service → Repository
  → Interceptors (sau controller, map response)
  → Serialization (class-transformer / ZodSerializerInterceptor)
  → Response
Exception ở bất kỳ bước nào → Exception Filter → response lỗi chuẩn
```

- Thứ tự global và local: global chạy trước per-controller/per-method; nhiều guard/interceptor cùng cấp chạy theo thứ tự khai báo.
- Chỉ `Guard` và `Middleware` chạy trước `Interceptor`; `Interceptor` bao quanh cả phần trước và sau khi controller xử lý.
- `Pipe` chạy sau `Interceptor` trước và trước thân handler.
- Exception ném ra từ guard, pipe, controller hay interceptor đều đi vào exception filter phù hợp.

## 2. Middleware

- Là function kiểu Express `(req, res, next)`, chạy trước guard. Dùng cho việc cấp thấp: gắn dữ liệu vào request, log thô, parse header. Không thấy kết quả sau controller nên không dùng để biến đổi response.
- Đăng ký bằng `app.use(...)` trong `main.ts` hoặc `configure(consumer: MiddlewareConsumer)` của module. Middleware chạy trước guard nên không phù hợp để kiểm tra quyền theo user (lúc này chưa có `@ActiveUser()`).
- Với Express adapter có thể dùng thư viện Express như `helmet`, `cors` trực tiếp trên `app`.

## 3. Guard

Guard trả lời câu hỏi "request này có được đi tiếp không?". Class `implements CanActivate`, nhận `ExecutionContext`, trả `boolean`/`Promise<boolean>` hoặc throw exception (401/403).

```ts
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const token = request.headers.authorization?.split(' ')[1]
    if (!token) throw new UnauthorizedException('Error.MissingAccessToken')

    try {
      request[REQUEST_USER_KEY] = await this.tokenService.verifyAccessToken(token)
      return true
    } catch {
      throw new UnauthorizedException('Error.InvalidAccessToken')
    }
  }
}
```

- Gắn bằng `@UseGuards(AccessTokenGuard)` ở controller hoặc method; nhiều guard = AND, chạy theo thứ tự khai báo.
- Guard toàn cục: đăng ký `{ provide: APP_GUARD, useClass: ... }` trong module để giữ DI. `app.useGlobalGuards(new Guard())` làm guard không inject được service.
- Mẫu metadata để bật/tắt auth theo route (`@Auth(...)`, `@IsPublic()`) được trình bày ở [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md).

## 4. Interceptor

Interceptor chạy trước và sau handler, nhận `Observable` từ `CallHandler`.

```ts
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name)

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = Date.now()
    const handler = `${context.getClass().name}.${context.getHandler().name}`

    return next.handle().pipe(tap(() => this.logger.log(`${handler} completed in ${Date.now() - startedAt}ms`)))
  }
}
```

- Phần trước `return next.handle().pipe(...)` là logic "before controller"; bên trong `.pipe(...)` là logic "after controller".
- `context.switchToHttp()` trả về adapter HTTP; `.getRequest()` / `.getResponse()` cho `method`, `url`, `headers`, `body`, `response.statusCode`. `ExecutionContext` còn hỗ trợ RPC/WebSocket nên luôn `switchToHttp()` trước khi đụng req/res.
- RxJS operator hay dùng: `map` (biến đổi dữ liệu), `tap` (side effect log/timing), `catchError` (đổi lỗi, dùng `throwError(() => new ...)`), `timeout(ms)` kèm `RequestTimeoutException`.
- Cách đăng ký:
  - Global không cần DI: `app.useGlobalInterceptors(new LoggingInterceptor())`.
  - Global cần DI: `{ provide: APP_INTERCEPTOR, useClass: TransformInterceptor }`.
  - Per-controller: `@UseInterceptors(X)` trên class; per-method: trên handler.
- Use case: log/timing, bọc response `{ data, statusCode }`, đổi lỗi ORM/DTO sang HTTP exception, cache response, set header.
- Cẩn thận khi có nhiều interceptor cùng bọc dữ liệu: thứ tự đăng ký quyết định interceptor nào chạy trước khi vào và chạy sau khi ra. `JsonSerializeInterceptor` phải chạy trước `ZodSerializerInterceptor` để `Date` kịp thành ISO string.

## 5. Pipe

Pipe nhận dữ liệu của từng tham số (body/query/param) hoặc toàn cục, biến đổi hoặc kiểm tra rồi mới đưa vào handler.

- Built-in: `ParseIntPipe` (string → number, lỗi 400), `ParseBoolPipe`, `ParseUUIDPipe`, `ValidationPipe` (class-validator), `ParseFilePipe` (upload).
- Cách dùng tại tham số: `@Param('id', ParseIntPipe) id: number`, `@UploadedFile(new ParseFilePipe({...}))`.
- Pipe toàn cục: `app.useGlobalPipes(new ValidationPipe(...))` hoặc provider `APP_PIPE`. Với pipe cần DI (Zod custom pipe có thể không cần DI nhưng guard/filter thì có), dùng `APP_PIPE`.
- Pipe không chỉ chuẩn hoá body mà còn chạy theo từng nguồn dữ liệu (`body`, `query`, `param`). Trong DTO, có thể dùng `ValidationPipe` cho toàn bộ handler. Với Zod, phần này được trình bày ở [Validation và serialization](./pattern-nestjs-validation-and-serialization.md).

## 6. Exception filter

- Nest có lớp bắt exception mặc định: `HttpException` trả JSON `{ statusCode, message, error }`; `Error` thường trả 500.
- Custom filter dùng `@Catch(HttpException)` để thêm logic (log `ZodSerializationException`, thêm metadata) rồi gọi `super.catch(exception, host)` khi kế thừa `BaseExceptionFilter`.
- Filter bắt tất cả dùng `@Catch()` + `HttpAdapterHost` để trả response lỗi thống nhất. Đặt `HttpAdapterHost` trong constructor để adapter luôn có mặt lúc xử lý.
- Filter chạy cho cả lỗi trong guard, pipe, interceptor và controller. Logic chi tiết ở [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md).

## 7. ExecutionContext, metadata và decorator

- `ExecutionContext` cung cấp `getClass()`, `getHandler()`, `getArgs()`, `switchToHttp()`; guard/interceptor/filter dùng để biết đang chạy ở class/method nào.
- Đọc metadata bằng `Reflector`: `reflector.getAllAndOverride(KEY, [context.getHandler(), context.getClass()])` để ưu tiên method rồi mới đến class. `reflector.get(KEY, context.getHandler())` chỉ đọc trên method.
- Các nhóm decorator chính:

| Nhóm      | Ví dụ                                                           | Ghi chú                                                |
| --------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| Class     | `@Module`, `@Controller`, `@Injectable`                         | Đăng ký thành phần với Nest                            |
| Method    | `@Get`, `@Post`, `@UseGuards`, `@UseInterceptors`, `@HttpCode`  | Gắn route và pipeline                                  |
| Parameter | `@Body`, `@Param`, `@Query`, `@Ip`, `@ActiveUser`, `@UserAgent` | Custom param decorator tạo bằng `createParamDecorator` |
| Metadata  | `@Auth`, `@IsPublic`, `@SkipThrottle`                           | `SetMetadata(key, value)` rồi đọc bằng `Reflector`     |

- Custom param decorator:

```ts
export const ActiveUser = createParamDecorator(
  (field: keyof AccessTokenPayload | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest()
    const user: AccessTokenPayload | undefined = request[REQUEST_USER_KEY]
    return field ? user?.[field] : user
  },
)
```

- Hằng key như `REQUEST_USER_KEY`, `AUTH_TYPE_KEY` nên đặt trong `shared/constants` và khai báo `as const` để giữ literal type.

## 8. Pitfall thường gặp

- Global guard áp cho mọi route, kể cả login/register; cần cơ chế public tường minh (`@IsPublic()`) thay vì tạo exception trong guard.
- `app.useGlobalGuards(new XGuard())` / `useGlobalInterceptors(new X())` làm mất DI; dùng `APP_GUARD`/`APP_INTERCEPTOR`.
- Quên `reflector.getAllAndOverride` khiến `@Auth()` đặt ở controller không có tác dụng.
- Một guard throw trong danh sách OR sẽ chặn các guard sau nếu vòng lặp không bắt lỗi và lưu `lastError`.
- Trong interceptor, response đã gửi mà vẫn ghi tiếp sẽ lỗi `headers already sent`; chỉ thao tác dữ liệu trong `pipe`.
- Đặt logic validation vào controller thay vì pipe/DTO khiến mọi handler tự lặp và dễ bỏ sót field lạ.
- `@Post()` mặc định trả 201; endpoint login/refresh cần 200 thì thêm `@HttpCode(HttpStatus.OK)`.

## 9. Liên quan

- [Kiến trúc module, dependency injection và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Interceptor, exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
