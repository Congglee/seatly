---
title: Request lifecycle và các loại decorator trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Request lifecycle và các loại decorator trong NestJS

> TL;DR: Một request đi qua **Middleware → Guard → Interceptor (trước) → Pipe → Controller → Service → Interceptor (sau) → Response**. Exception ở bất kỳ bước nào đi vào **Exception Filter**. Nhớ thứ tự này để đặt đúng logic: xác thực ở Guard, kiểm tra input ở Pipe, log/biến đổi ở Interceptor, chuẩn hoá lỗi ở Filter.

## 1. Luồng tổng quát

```text
Request
  → Middleware (Express)
  → Guards
  → Interceptors (trước controller)
  → Pipes (validate / transform input)
  → Controller → Service → Repository
  → Interceptors (sau controller, map response)
  → Response
Exception ở bất kỳ bước nào → Exception Filter
```

- Global chạy trước cấp controller/method; nhiều guard/interceptor cùng cấp chạy theo thứ tự khai báo.
- Pipe chạy sau interceptor trước và trước thân handler.
- Exception từ guard, pipe, interceptor hay controller đều vào filter.

## 2. Chọn đúng thành phần

| Thành phần           | Làm gì                                                 | Không nên dùng để                       |
| -------------------- | ------------------------------------------------------ | --------------------------------------- |
| **Middleware**       | Việc cấp thấp: gắn dữ liệu, log thô, parse header      | Kiểm tra quyền theo user (chưa có user) |
| **Guard**            | Trả lời "request này có được đi tiếp không?" (401/403) | Biến đổi dữ liệu hay ghi log chi tiết   |
| **Interceptor**      | Bọc trước/sau handler: log, timing, map response, lỗi  | Viết logic validation                   |
| **Pipe**             | Biến đổi/validate từng tham số (body, query, param)    | Phân quyền                              |
| **Exception filter** | Chuẩn hoá response lỗi                                 | Chứa logic nghiệp vụ                    |

## 3. Guard, Interceptor, Pipe và Filter

### Guard

```ts
@Injectable()
export class AccessTokenGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    // Đọc token, verify, gắn user vào request...
    return true // hoặc throw UnauthorizedException
  }
}
```

- Gắn bằng `@UseGuards(...)`; nhiều guard là AND theo thứ tự khai báo.
- Guard toàn cục cần DI thì đăng ký `{ provide: APP_GUARD, useClass: ... }`.
- Mẫu `@Auth()`/`@IsPublic()` xem ở [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md).

### Interceptor

```ts
intercept(context: ExecutionContext, next: CallHandler) {
  const started = Date.now()
  return next.handle().pipe(
    tap(() => this.logger.log(`Xong sau ${Date.now() - started}ms`)),
  )
}
```

- Trước `next.handle()` là logic chạy trước controller; trong `.pipe(...)` là logic chạy sau controller.
- `context.switchToHttp()` cho `getRequest()`/`getResponse()`; luôn gọi trước khi dùng req/res.
- Operator hay dùng: `map` (biến đổi dữ liệu), `tap` (log/timing), `catchError` (đổi lỗi), `timeout`.
- Interceptor cần DI đăng ký bằng `APP_INTERCEPTOR`; không cần DI có thể dùng `app.useGlobalInterceptors(...)`.
- `JsonSerializeInterceptor` phải chạy trước `ZodSerializerInterceptor` để `Date` kịp chuyển thành ISO string.

### Pipe

- Built-in: `ParseIntPipe`, `ParseUUIDPipe`, `ParseBoolPipe`, `ParseFilePipe`, `ValidationPipe`.
- Dùng tại tham số: `@Param('id', ParseIntPipe) id: number`.
- Dùng toàn cục bằng `APP_PIPE` (hoặc `app.useGlobalPipes` nếu không cần DI).
- Với Zod, xem [Validation và serialization](./pattern-nestjs-validation-and-serialization.md).

### Exception filter

- Mặc định `HttpException` trả JSON `{ statusCode, message, error }`; `Error` thường trả 500.
- `@Catch(HttpException)` để log thêm (ví dụ `ZodSerializationException`); kế thừa `BaseExceptionFilter` thì gọi `super.catch(exception, host)` sau khi xử lý.
- `@Catch()` + `HttpAdapterHost` dùng khi muốn mọi lỗi trả cùng một shape an toàn.
- Chi tiết ở [Exception và logging](./pattern-nestjs-errors-and-logging.md).

## 4. ExecutionContext, metadata và decorator

- `ExecutionContext` cung cấp `getClass()`, `getHandler()`, `getArgs()`, `switchToHttp()` để biết đang chạy ở class/method nào.
- Đọc metadata bằng `Reflector`:

```ts
this.reflector.getAllAndOverride(KEY, [context.getHandler(), context.getClass()])
```

Thứ tự `[handler, class]` giúp metadata ở method thắng class. `reflector.get(KEY, handler)` chỉ đọc trên method.

| Nhóm decorator | Ví dụ                                                          | Vai trò                                |
| -------------- | -------------------------------------------------------------- | -------------------------------------- |
| Class          | `@Module`, `@Controller`, `@Injectable`                        | Đăng ký thành phần với Nest            |
| Method         | `@Get`, `@Post`, `@UseGuards`, `@UseInterceptors`, `@HttpCode` | Gắn route và pipeline                  |
| Parameter      | `@Body`, `@Param`, `@Query`, `@Ip`, `@ActiveUser`              | Lấy dữ liệu từ request                 |
| Metadata       | `@Auth`, `@IsPublic`, `@SkipThrottle`                          | `SetMetadata` để guard/interceptor đọc |

Custom param decorator:

```ts
export const ActiveUser = createParamDecorator(
  (field: keyof AccessTokenPayload | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest()
    const user: AccessTokenPayload | undefined = request[REQUEST_USER_KEY]
    return field ? user?.[field] : user
  },
)
```

- Hằng metadata như `REQUEST_USER_KEY`, `AUTH_TYPE_KEY` đặt trong `shared/constants`, khai báo `as const` để giữ literal type.

## 5. Cạm bẫy thường gặp

- `app.useGlobalGuards(new XGuard())` làm mất DI; dùng `APP_GUARD`.
- Quên `getAllAndOverride` khiến `@Auth()` đặt ở controller không có tác dụng.
- Guard trả `false` khác guard ném `HttpException`; đừng bọc `catch` rồi đổi mọi lỗi thành 401, sẽ biến 403 thành 401.
- Response đã gửi mà interceptor ghi tiếp dễ lỗi `headers already sent`.
- `@Post()` mặc định 201; API cần 200 phải thêm `@HttpCode(HttpStatus.OK)`.
- Đặt validation trong controller thay vì pipe/DTO khiến handler lặp code và dễ bỏ sót field lạ.

## 6. Liên quan

- [Kiến trúc module, DI và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
