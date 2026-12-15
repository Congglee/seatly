---
title: Exception filter, error module và logging trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Exception filter, error module và logging trong NestJS

> TL;DR: Nest đã có lớp exception mặc định; chỉ viết thêm filter khi cần log hoặc chuẩn hoá lỗi đặc biệt. Gom exception dùng lại vào file `*.error.ts`, map lỗi ORM bằng type predicate, và luôn `throw` lại `HttpException` trong `try/catch`. Logging dùng `Logger` có context; production ghi file bằng `nestjs-pino` với `bufferLogs` và serializer gọn.

## 1. Exception built-in và quy ước khai báo

Nest tự chuyển exception thành response JSON `{ statusCode, message, error }`:

| Exception                      | Status | Khi dùng                                                           |
| ------------------------------ | ------ | ------------------------------------------------------------------ |
| `BadRequestException`          | 400    | Dữ liệu sai logic nghiệp vụ cơ bản (ví dụ trạng thái không hợp lệ) |
| `UnauthorizedException`        | 401    | Thiếu/sai token, chưa xác thực                                     |
| `ForbiddenException`           | 403    | Đã xác thực nhưng thiếu quyền                                      |
| `NotFoundException`            | 404    | Không tìm thấy tài nguyên                                          |
| `ConflictException`            | 409    | Xung đột trạng thái/phiên bản                                      |
| `UnprocessableEntityException` | 422    | Lỗi validation theo field (mảng `{ message, path }`)               |
| `InternalServerErrorException` | 500    | Lỗi hệ thống không lường trước                                     |

Quy ước gom exception vào `*.error.ts` của module, lỗi dùng chung ở `shared/error.ts`:

```ts
export const NotFoundRecordException = new NotFoundException('Error.NotFound')

export const InvalidOTPException = new UnprocessableEntityException([{ message: 'Error.InvalidOTP', path: 'code' }])

export const VersionConflictException = new ConflictException('Error.VersionConflict')
```

- Tạo exception một lần rồi export constant để tái sử dụng; không `new` lặp lại trong service.
- Hậu tố `Exception` cho `HttpException`, hậu tố `Error` cho `Error` thuần (ví dụ lỗi parse user info từ provider).
- Message là **key ổn định** (`Error.InvalidOTP`) để client tự render theo ngôn ngữ; danh sách key là một phần hợp đồng API. Nếu backend trả câu đã dịch sẵn, client đổi ngôn ngữ sẽ thấy lệch ngôn ngữ trong thông báo cũ.
- Lỗi validation gắn `path` theo tên field (hoặc `field` trong object) để frontend tô đúng ô nhập.
- Không trả stack trace, message nội bộ hay tên bảng/cột trong response production.

## 2. `HttpExceptionFilter` cho lỗi serialization

```ts
@Catch(HttpException)
export class HttpExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  catch(exception: HttpException, host: ArgumentsHost) {
    if (exception instanceof ZodSerializationException) {
      const zodError = exception.getZodError()
      if (zodError instanceof ZodError) {
        this.logger.error(`ZodSerializationException: ${zodError.message}`)
      }
    }

    super.catch(exception, host)
  }
}
```

- `@Catch(HttpException)` chỉ bắt exception loại HTTP; exception không phải `HttpException` do filter mặc định xử lý.
- `exception.getZodError()` trả `unknown`; phải `instanceof` trước khi đọc `message`. Tên lớp có thể là `ZodError` hoặc `ZodErrorV4` tùy bản `nestjs-zod`, bản chất vẫn là kiểm tra runtime.
- Đăng ký bằng `APP_FILTER` để giữ DI. Filter kế thừa `BaseExceptionFilter` phải gọi `super.catch(exception, host)` sau khi log để trả response chuẩn.
- `ZodSerializationException` xảy ra **sau khi** handler đã chạy (có thể đã ghi DB); chỉ log và báo lỗi server, không retry ghi dữ liệu một cách mù quáng.

## 3. `CatchEverythingFilter`

Khi muốn mọi lỗi (kể cả lỗi ORM) trả về cùng một shape an toàn:

```ts
@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost
    const ctx = host.switchToHttp()
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR
    const message = exception instanceof HttpException ? exception.message : 'Internal server error'

    httpAdapter.reply(ctx.getResponse(), { statusCode: status, message }, status)
  }
}
```

- `@Catch()` không tham số bắt mọi loại exception.
- Lấy `httpAdapter` từ `HttpAdapterHost` trong `catch` để chắc chắn adapter đã sẵn sàng.
- Có thể map lỗi Prisma unique (`P2002`) sang `HttpStatus.CONFLICT` với message trung tính `Record already exists`, không lộ `meta.modelName` hay tên cột.

Đánh đổi cần biết:

- Filter bắt tất cả thường thay mất message chi tiết theo field và key lỗi nghiệp vụ của exception nếu không xử lý riêng `HttpException`.
- `try/catch` trong service vẫn cần khi muốn trả lỗi khác nhau cho từng field/nhánh nghiệp vụ.
- Không dùng `instanceof Error` để map mọi lỗi thành `BadRequestException`; `ForbiddenException` cũng là `Error` nên sẽ bị biến thành 400.

## 4. Kỷ luật `try/catch` và map lỗi ORM

Chỉ bọc `try/catch` quanh lời gọi có thể phát sinh lỗi cần đổi status/message. Trong `catch`:

1. Đổi lỗi đã nhận diện bằng type predicate cụ thể (`P2002`, `P2003`, `P2025`...).
2. Không map được thì **`throw error` lại nguyên vẹn**. Không `return`, không bọc lại bằng lỗi chung.
3. Nếu bọc cả code có thể ném `HttpException`, kiểm tra và rethrow trước: `if (error instanceof HttpException) throw error`.

Type predicate giúp thu hẹp kiểu an toàn:

```ts
import { Prisma } from '@prisma/client'

export function isUniqueConstraintPrismaError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export function isNotFoundPrismaError(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025'
}
```

Gợi ý map status:

| Lỗi                      | Status       | Cách trả                                                                |
| ------------------------ | ------------ | ----------------------------------------------------------------------- |
| `P2002` unique           | 422 hoặc 409 | Exception kèm `path` field bị trùng để frontend hiển thị                |
| `P2003` foreign key      | 422          | Gắn `path` là field FK client gửi                                       |
| `P2025` record not found | 404          | `NotFoundRecordException`                                               |
| Đọc trả `null`           | 404          | Kiểm tra tường minh rồi ném `NotFoundRecordException`                   |
| Sai trạng thái nghiệp vụ | 400          | `BadRequestException` (phân biệt với 404)                               |
| Token JWT lỗi            | 401          | Kiểm tra `error instanceof Error && error.name === 'JsonWebTokenError'` |

- Lỗi unique từ race condition vẫn có thể xảy ra dù đã kiểm tra ở tầng ứng dụng; luôn có unique index ở DB và bắt `P2002` làm chốt chặn cuối.
- Lỗi trả về từ service cũng có thể để controller/filter xử lý; đừng lặp code map `try/catch` ở nhiều nơi, tách helper hoặc để `CatchEverythingFilter` lo phần chung.

## 5. Logging với `Logger` mặc định

- `Logger` của Nest in ra terminal theo format `[Nest] <pid> - <time> LEVEL [<Context>] <message> +<ms>`.
- Trong class dùng `new Logger(ClassName.name)` thay vì `console.log` để log có context và bật/tắt theo level được.
- Cấu hình khi bootstrap: `NestFactory.create(AppModule, { logger: false })` tắt log; `{ logger: ['error', 'warn'] }` lọc level; `new ConsoleLogger({ json: true })` để in JSON.
- Log request/response bằng `LoggingInterceptor`: trước `next.handle()` ghi nhận thời điểm, trong `tap` ghi lại status/thời gian. Không log body mặc định vì có thể chứa mật khẩu/token/PII.
- Logger mặc định chỉ ghi terminal, không ghi file; terminal đóng hoặc restart là mất log khởi động.

## 6. Logging production với `nestjs-pino`

```ts
LoggerModule.forRoot({
  pinoHttp: {
    level: envConfig.NODE_ENV === 'test' ? 'silent' : 'info',
    serializers: {
      req(req: any) {
        return { method: req.method, url: req.url, query: req.query, params: req.params }
      },
      res(res: any) {
        return { statusCode: res.statusCode }
      },
    },
    stream: pino.destination({
      dest: path.resolve('logs/app.log'),
      sync: false,
      mkdir: true,
    }),
  },
})
```

- `serializer` lọc bớt header/cookie/IP để log gọn, tránh ghi dữ liệu nhạy cảm.
- `pino.destination` ghi bất đồng bộ, `mkdir: true` tự tạo thư mục `logs/`; thêm `logs/` vào `.gitignore`.
- Khi có `stream` file, pino không còn ghi terminal; nếu muốn cả hai thì cấu hình `transport`/`targets`.
- Trong `main.ts`:

```ts
const app = await NestFactory.create(AppModule, { bufferLogs: true })
app.useLogger(app.get(Logger)) // Logger từ nestjs-pino
```

`bufferLogs: true` giữ log bootstrap cho tới khi thay logger; quên `useLogger` có thể mất log khởi động.

- Pino tự log request (`request complete`) kèm `req.*`, `res.statusCode`, `responseTime`; **không log response body** mặc định. Muốn log body thì làm trong interceptor có chọn lọc vì log body hàng loạt rất nhanh phình file.
- Error 5xx nên gắn `requestId`/context để lần theo log; 4xx validation không nên log mức error ào ạt.

## 7. Checklist

- [ ] Exception dùng chung đặt trong `*.error.ts`/`shared/error.ts`, không `new` lặp lại.
- [ ] `HttpException` được rethrow nguyên vẹn trong mọi `try/catch`.
- [ ] Map ORM bằng type predicate, mặc định 500 cho lỗi chưa nhận diện.
- [ ] Log `ZodSerializationException` và lỗi 5xx; không log header/body nhạy cảm.
- [ ] `logs/` đã gitignore; `.env` không bao giờ bị log.
- [ ] Response lỗi production không lộ stack trace, tên cột/bảng hay chi tiết nội bộ.

## 8. Liên quan

- [Request lifecycle và các loại decorator](./concept-nestjs-request-lifecycle.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Swagger, rate limit, Helmet và Pino logging](./pattern-nestjs-http-hardening.md)
- [Tích hợp Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
