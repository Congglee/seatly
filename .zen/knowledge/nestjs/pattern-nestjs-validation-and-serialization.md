---
title: Validation và serialization trong NestJS với Zod
type: knowledge
status: active
updated: 2026-12-16
---

# Validation và serialization trong NestJS với Zod

> TL;DR: NestJS kiểm tra input bằng `Pipe` và chuẩn hoá output bằng `Interceptor`. Với Zod, schema đóng vai trò hợp đồng dùng chung; `createZodDto` biến schema thành DTO class cho Nest, `createZodValidationPipe` tuỳ biến lỗi 422, còn `ZodSerializerInterceptor` cắt field theo response schema. Từ `nestjs-zod` v5 và Zod v4, cần chú ý `cleanupOpenApiDoc`, `error.issues`, `z.iso.datetime()` và cách serialize `Date`.

## 1. Luồng xử lý

```text
Request → ValidationPipe (kiểm tra body/query/param) → Controller/Service
Response → ZodSerializerInterceptor (lọc shape) → JSON ra client
```

`Pipe` chạy trước handler và nhận `metadata` để biết đang validate body, query hay param. `Interceptor` chạy sau handler, có thể map dữ liệu trả về trước khi serialize. Schema có thể tái sử dụng cho model, request DTO và response DTO, nhưng body và response nên có schema riêng vì mục đích khác nhau.

## 2. Khai báo schema và DTO

```ts
import { createZodDto } from 'nestjs-zod'
import { z } from 'zod'

export const RegisterBodySchema = z
  .object({ email: z.email(), password: z.string().min(6), confirmPassword: z.string() })
  .strict()
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: 'custom', message: 'Error.PasswordMismatch', path: ['confirmPassword'] })
    }
  })
export class RegisterBodyDTO extends createZodDto(RegisterBodySchema) {}
```

Quy ước nên giữ:

- **Body dùng `.strict()`** để chặn field lạ. Nếu không strict, client gửi thêm `roleId` hay `isAdmin` vẫn lọt vào handler.
- **Không dùng `.strict()` cho response schema.** Chỉ cần schema mô tả các field được phép trả ra; field dư trong kết quả service sẽ bị `ZodSerializerInterceptor` loại bỏ. Nếu response schema strict, field dư làm ném `ZodSerializationException` và trả 500, dù dữ liệu đã ghi vào database xong.
- Dùng `.pick()`, `.omit()`, `.extend()`, `.partial()` để tái sử dụng model thay vì khai báo lại từ đầu.
- `z.enum([...])` phải được gọi như hàm. Quên gọi sẽ khiến `.strict()` báo `Unrecognized keys`.
- Hằng số enum nên khai báo `as const` để TypeScript giữ literal type. Thiếu `as const` thường lộ lỗi type ở một field khác (ví dụ `roleId`), không phải ở field enum.
- Tách tên constant và type: `TypeOfVerificationCode` cho object, `TypeOfVerificationCodeType` cho union type.
- Query/param từ HTTP luôn là string: dùng `z.coerce.number().int().positive().default(1)` cho phân trang, `z.preprocess(...)` cho boolean hoặc mảng filter nhận một phần tử.
- `superRefine` phù hợp cho ràng buộc nhiều field (mật khẩu khớp, chỉ gửi một trong hai mã, không gửi cả hai). Message nên là key ổn định như `Error.InvalidOTP` để client tự dịch.

DTO class sinh từ `createZodDto(schema)` dùng trực tiếp trong tham số controller:

```ts
@Post('register')
@IsPublic()
@ZodSerializerDto(RegisterResDTO)
register(@Body() body: RegisterBodyDTO) {
  return this.authService.register(body)
}
```

## 3. Custom validation pipe và lỗi 422

`ZodValidationPipe` mặc định trả 400. Nhiều dự án muốn 422 kèm `path` dạng string để frontend map vào từng ô nhập:

```ts
import { UnprocessableEntityException } from '@nestjs/common'
import { createZodValidationPipe } from 'nestjs-zod'
import { ZodError } from 'zod'

const CustomZodValidationPipe = createZodValidationPipe({
  createValidationException: (error: ZodError) => {
    return new UnprocessableEntityException(error.issues.map((issue) => ({ ...issue, path: issue.path.join('.') })))
  },
})
export default CustomZodValidationPipe
```

- Zod v4 đổi `error.errors` thành **`error.issues`**.
- `issue.path` là mảng (`['items', 0, 'name']`); `join('.')` biến thành `items.0.name` trong response.
- Ở `nestjs-zod` v5, class `ZodValidationPipe` không còn được export; dùng `createZodValidationPipe` rồi export biến pipe như trên.
- Schema model trong response nên giữ message ngắn gọn; response serialization không cần rule chi tiết cho từng field, chỉ cần lọc shape.

Đăng ký pipe toàn cục trong `AppModule` bằng token thay vì `app.useGlobalPipes` để vẫn inject được dependency nếu sau này cần:

```ts
providers: [
  { provide: APP_PIPE, useClass: CustomZodValidationPipe },
  { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
]
```

## 4. Serialization response

`ZodSerializerInterceptor` nhận dữ liệu handler trả về, parse theo response schema và chỉ giữ field có trong schema.

```ts
@Controller('auth')
export class AuthController {
  @Get('me')
  @ZodSerializerDto(UserResDTO)
  me(@ActiveUser('userId') userId: string) {
    return this.authService.me(userId)
  }
}
```

Từ `nestjs-zod` v5, cách khuyến nghị là decorator `@ZodResponse({ type: DTO })`. Decorator này vừa serialize vừa ràng buộc kiểu trả về của method ở mức TypeScript, giúp phát hiện lệch schema ngay lúc compile thay vì lúc gọi API:

```ts
import { ZodResponse } from 'nestjs-zod'

@ZodResponse({ type: HealthResponseDto })
@Get('health')
getHealth(): HealthResponse {
  return this.healthService.get()
}
```

`@ZodSerializerDto` cũng có thể đăng ký global bằng `ZodSerializerInterceptor` qua `APP_INTERCEPTOR`; chọn một cách nhất quán trong module.

`@ZodSerializerDto(DTO)` vẫn tồn tại và vẫn chạy được trong v5, nhưng không ràng buộc chặt kiểu trả về bằng `@ZodResponse`. Chọn một cách nhất quán trong module.

Khi serialization lỗi:

- Lỗi xảy ra **sau** khi service đã chạy và có thể đã ghi database. Log đầy đủ `ZodSerializationException` để thấy field nào lệch.
- `HttpExceptionFilter` có thể bắt riêng `ZodSerializationException`:

```ts
@Catch(HttpException)
export class HttpExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)
  catch(exception: HttpException, host: ArgumentsHost) {
    if (exception instanceof ZodSerializationException) {
      const zodError = exception.getZodError()
      if (zodError instanceof ZodError) this.logger.error(`ZodSerializationException: ${zodError.message}`)
    }
    super.catch(exception, host)
  }
}
```

- `exception.getZodError()` trả về `unknown`; phải kiểm tra `instanceof ZodError` trước khi đọc `message`. Tên lớp có thể là `ZodError` từ `zod` hoặc `ZodErrorV4` tuỳ bản `nestjs-zod`, nhưng bản chất vẫn là type guard.
- Đăng ký filter bằng `APP_FILTER`; nếu register bằng `useGlobalFilters` thì phần lớn filter sẽ chạy ngoài phạm vi DI, không inject được service.

## 5. Zod v4 và nestjs-zod v5: các breaking change

| Thay đổi             | Trước                            | Sau                                                                        |
| -------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| Swagger integration  | `patchNestjsSwagger()`           | `cleanupOpenApiDoc(document)` bọc document trước khi `SwaggerModule.setup` |
| Lỗi Zod              | `error.errors`                   | `error.issues`                                                             |
| Pipe                 | export class `ZodValidationPipe` | `createZodValidationPipe({ createValidationException })`                   |
| Serializer decorator | `@ZodSerializeDto(DTO)`          | `@ZodResponse({ type: DTO })` khuyến nghị                                  |
| Schema ngày giờ      | `z.date()` / `z.coerce.date()`   | `z.iso.datetime()` (hoặc `DateTimeSchema` custom)                          |
| Schema email         | `z.string().email()`             | `z.email()`                                                                |

### 5.1. Vấn đề `toJSONSchema` với `z.date()`

Zod v4 dùng `toJSONSchema()` bên trong `nestjs-zod` v5 để sinh JSON Schema cho Swagger. Hàm này không biểu diễn được `z.date()` (và một số type như `bigint`). Vì vậy các schema có datetime phải chuyển sang ISO string schema.

Đổi `z.date()` sang `z.iso.datetime()` làm kiểu infer đổi từ `Date` sang `string`, trong khi Prisma trả về `Date`. Có ba cách xử lý:

1. Đổi return type repository sang `Promise<...>` dùng string — mất hợp đồng dữ liệu thật và dễ sai.
2. Ép `as any` ở repository — chỉ che lỗi compile; runtime vẫn là `Date` nên serializer vỡ với lỗi 500.
3. Chuẩn hoá trước khi serialize. Cách sạch là dùng `DateTimeSchema` custom nhận ISO string nhưng output `Date`, kết hợp interceptor chuyển `Date` sang ISO string trước khi `ZodSerializerInterceptor` chạy:

```ts
export const DateTimeSchema = z.iso.datetime({ offset: true, local: true }).overwrite(((value: string) => {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  return new Date(hasTimezone ? value : `${value}Z`)
}) as any) as unknown as z.ZodType<Date, string>
```

`JsonSerializeInterceptor` chạy trước serializer, biến toàn bộ response thành plain JSON (`JSON.parse(JSON.stringify(data))`) để `Date` trở thành ISO string. Nếu trộn nửa vời giữa `DateTimeSchema`, `@Serialize` và serialize thủ công, rất dễ phát sinh so sánh `Date` với string sai hoặc lỗi lúc runtime.

### 5.2. Decorator `@Serialize` / `@SerializeOn`

`@Serialize` (method) và `@SerializeOn` / `@SerializeAll` (class) cũng dùng `JSON.parse(JSON.stringify(result))` để chuyển `Date` thành string. Chúng hữu ích khi một vài endpoint cần chuẩn hoá riêng lẻ, nhưng không nên dùng song song với `JsonSerializeInterceptor` toàn cục nếu không có lý do rõ ràng.

### 5.3. Pitfall sau khi serialize

- `Date` đã thành string; mọi phép so sánh ngày phải bọc `new Date(value)`.
- Chỗ cần string phải gọi `.toISOString()` tường minh.
- Response 500 mà terminal im lặng thường do nhánh `ZodSerializationException` chưa log; thêm log trước khi debug tiếp.
- Nâng version major nên chạy `ncu -u`, `pnpm install`, rồi `typecheck/build` để lộ lỗi type. Đọc `migration.md` của package khi thấy breaking change.

## 6. Checklist nhanh

- [ ] Body schema dùng `.strict()`; response schema thì không.
- [ ] Field nhạy cảm (`password`, `totpSecret`, `token_hash`) không có trong response schema; kiểm tra bằng test hoặc `@Exclude` nếu dùng class-transformer.
- [ ] Schema datetime thống nhất `z.iso.datetime()` hoặc `DateTimeSchema`; không trộn `z.date()`.
- [ ] Filter đã log `ZodSerializationException` với thông tin đủ để debug.
- [ ] Query string đã ép kiểu bằng `z.coerce` hoặc `z.preprocess`.
- [ ] Nếu nâng `zod`/`nestjs-zod`, cập nhật `cleanupOpenApiDoc`, `error.issues`, `ZodResponse` và chạy lại test.

## 7. Liên quan

- [Request lifecycle và decorator](./concept-nestjs-request-lifecycle.md)
- [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
- [Swagger, rate limit, Helmet và Pino logging](./pattern-nestjs-http-hardening.md)
