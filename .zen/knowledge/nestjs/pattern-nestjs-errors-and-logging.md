---
title: Exception filter, error module và logging trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Exception filter, error module và logging trong NestJS

> TL;DR: Nest tự đổi `HttpException` thành JSON `{ statusCode, message, error }`; chỉ viết filter khi cần log hoặc chuẩn hoá lỗi đặc biệt. Gom exception tái dùng vào `*.error.ts` với message key ổn định, map lỗi Prisma bằng type predicate và luôn `throw error` lại trong `try/catch`. Log bằng `Logger` hoặc `nestjs-pino` ở production; không log body/header nhạy cảm.

## 1. Exception built-in và quy ước khai báo

| Exception                      | Status | Khi dùng                                        |
| ------------------------------ | ------ | ----------------------------------------------- |
| `BadRequestException`          | 400    | Dữ liệu/trạng thái nghiệp vụ không hợp lệ       |
| `UnauthorizedException`        | 401    | Thiếu hoặc sai token                            |
| `ForbiddenException`           | 403    | Đã xác thực nhưng thiếu quyền                   |
| `NotFoundException`            | 404    | Không tìm thấy tài nguyên                       |
| `ConflictException`            | 409    | Xung đột trạng thái/phiên bản                   |
| `UnprocessableEntityException` | 422    | Lỗi validation theo field (`{ message, path }`) |
| `InternalServerErrorException` | 500    | Lỗi không lường trước                           |

Gom exception vào `*.error.ts` của module, lỗi dùng chung ở `shared/error.ts`:

```ts
export const NotFoundRecordException = new NotFoundException('Error.NotFound')
export const InvalidOTPException = new UnprocessableEntityException([{ message: 'Error.InvalidOTP', path: 'code' }])
export const VersionConflictException = new ConflictException('Error.VersionConflict')
```

- Tạo exception một lần rồi export constant; không `new` lặp lại trong service.
- Hậu tố `Exception` cho `HttpException`, `Error` cho `Error` thuần.
- Message là **key ổn định** (`Error.InvalidOTP`) để client tự dịch; lỗi validation gắn `path` theo field.
- Không trả stack trace, tên bảng/cột hay message nội bộ ra production.

## 2. Filter cho lỗi serialization

```ts
@Catch(HttpException)
export class HttpExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  catch(exception: HttpException, host: ArgumentsHost) {
    if (exception instanceof ZodSerializationException) {
      const zodError = exception.getZodError()
      if (zodError instanceof ZodError) this.logger.error(zodError.message)
    }
    super.catch(exception, host)
  }
}
```

- `@Catch(HttpException)` chỉ bắt lỗi HTTP; exception khác do filter mặc định xử lý.
- `getZodError()` trả `unknown`; phải kiểm tra `instanceof ZodError` trước khi đọc `message`.
- Đăng ký bằng `APP_FILTER` để giữ DI; nhớ `super.catch(...)`.
- `ZodSerializationException` xảy ra **sau khi** handler đã chạy (có thể đã ghi DB); chỉ log và báo lỗi, không retry ghi mù quáng.

## 3. Filter bắt mọi lỗi

```ts
@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.httpAdapterHost
    const ctx = host.switchToHttp()
    const status = exception instanceof HttpException ? exception.getStatus() : 500
    const message = exception instanceof HttpException ? exception.message : 'Internal server error'
    httpAdapter.reply(ctx.getResponse(), { statusCode: status, message }, status)
  }
}
```

- `@Catch()` không tham số bắt mọi exception; lấy adapter qua `HttpAdapterHost`.
- Có thể map Prisma `P2002` sang 409 với message trung tính; không lộ tên model/cột.
- Đánh đổi: filter bắt tất cả dễ làm mất message theo field của `HttpException` nếu không xử lý riêng. `try/catch` trong service vẫn cần cho từng nhánh nghiệp vụ.
- Không dùng `instanceof Error` để đổi mọi lỗi thành 400; `ForbiddenException` cũng là `Error`.

## 4. Kỷ luật `try/catch` và map lỗi ORM

Chỉ bọc `try/catch` quanh lời gọi có thể lỗi cần đổi status/message. Trong `catch`:

1. Nếu gặp `HttpException` do chính mình ném, `throw error` lại.
2. Nhận diện lỗi ORM bằng type predicate cụ thể.
3. Không map được thì `throw error` nguyên vẹn, không trả `null` hay bọc lỗi chung.

```ts
export function isUniqueConstraintPrismaError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}
```

| Lỗi                      | Status       | Cách trả                                              |
| ------------------------ | ------------ | ----------------------------------------------------- |
| `P2002` unique           | 409 hoặc 422 | Exception kèm `path` field bị trùng                   |
| `P2003` foreign key      | 422          | Gắn `path` là field FK client gửi                     |
| `P2025` not found        | 404          | `NotFoundRecordException`                             |
| Đọc trả `null`           | 404          | Kiểm tra tường minh rồi ném `NotFoundRecordException` |
| Sai trạng thái nghiệp vụ | 400          | `BadRequestException`                                 |
| Lỗi JWT                  | 401          | Kiểm tra `error.name === 'JsonWebTokenError'`         |

- Race condition vẫn có thể tạo trùng dù đã kiểm tra ở tầng ứng dụng; luôn có unique index ở DB và bắt `P2002` làm chốt cuối.

## 5. Logging

- Trong class dùng `new Logger(ClassName.name)` thay `console.log` để log có context và bật/tắt theo level.
- Không log body mặc định vì có thể chứa mật khẩu, token hoặc PII.
- `Logger` mặc định chỉ ghi terminal; restart là mất log khởi động.

Pino cho production:

```ts
LoggerModule.forRoot({
  pinoHttp: {
    level: envConfig.NODE_ENV === 'test' ? 'silent' : 'info',
    serializers: {
      req: (req) => ({ method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    stream: pino.destination({ dest: path.resolve('logs/app.log'), sync: false, mkdir: true }),
  },
})
```

- Trong `main.ts`: `NestFactory.create(AppModule, { bufferLogs: true })` rồi `app.useLogger(app.get(Logger))`. Quên `useLogger` có thể mất log bootstrap.
- Pino tự log request/status/thời gian, không log response body. Thêm `logs/` vào `.gitignore`.
- 5xx nên có `requestId`/context để lần theo; lỗi 4xx validation không log mức error tràn lan.

## 6. Checklist

- [ ] Exception dùng chung đặt trong `*.error.ts`/`shared/error.ts`.
- [ ] `HttpException` luôn được rethrow nguyên vẹn.
- [ ] Map ORM bằng type predicate; lỗi lạ trả 500.
- [ ] Có log `ZodSerializationException` và 5xx; không log secret/body nhạy cảm.
- [ ] `logs/`, `.env` không commit; response production không lộ stack trace.

## 7. Liên quan

- [Request lifecycle và decorator](./concept-nestjs-request-lifecycle.md)
- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md)
- [Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
