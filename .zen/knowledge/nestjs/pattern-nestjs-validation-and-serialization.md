---
title: Validation và serialization trong NestJS với Zod
type: knowledge
status: active
updated: 2026-12-26
---

# Validation và serialization trong NestJS với Zod

> TL;DR: Zod schema là hợp đồng dùng chung. `createZodDto` biến schema thành DTO cho controller; pipe kiểm tra input và trả 422 kèm `path`; `ZodSerializerInterceptor`/`@ZodResponse` lọc response đúng field. Body schema dùng `.strict()`, response schema thì **không**. Với Zod 4 + `nestjs-zod` 5, nhớ `error.issues`, `cleanupOpenApiDoc`, `@ZodResponse` và thống nhất cách xử lý ngày giờ.

## 1. Luồng xử lý

```text
Request  → Validation pipe (kiểm tra body/query/param) → Controller/Service
Response → ZodSerializerInterceptor (lọc field)         → JSON ra client
```

Schema có thể tái sử dụng cho model, request DTO và response DTO, nhưng nên tách schema body và schema response vì mục đích khác nhau.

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

export class RegisterBodyDto extends createZodDto(RegisterBodySchema) {}
```

Quy tắc nên nhớ:

- **Body dùng `.strict()`** để chặn field lạ như `roleId` hay `isAdmin`.
- **Response schema không dùng `.strict()`**. Serializer sẽ bỏ field dư ngoài schema; nếu strict, field dư có thể gây `ZodSerializationException` (500) sau khi dữ liệu đã ghi.
- Tái sử dụng bằng `.pick()`, `.omit()`, `.extend()`, `.partial()` thay vì khai báo lại.
- `z.enum([...])` phải gọi như hàm; quên gọi thường báo lỗi `Unrecognized keys` khó hiểu.
- Hằng số enum khai báo `as const` để giữ literal type.
- Query/param HTTP luôn là string: dùng `z.coerce.number().int().positive().default(1)` cho số, `z.preprocess(...)` cho boolean/mảng.
- `superRefine` phù hợp cho rule nhiều field (mật khẩu khớp, chỉ gửi một trong hai mã). Message nên là key ổn định như `Error.InvalidOTP` để client tự dịch.

## 3. Pipe trả 422 kèm field

```ts
import { UnprocessableEntityException } from '@nestjs/common'
import { createZodValidationPipe } from 'nestjs-zod'

const CustomZodValidationPipe = createZodValidationPipe({
  createValidationException: (error) =>
    new UnprocessableEntityException(error.issues.map((issue) => ({ ...issue, path: issue.path.join('.') }))),
})

// AppModule: { provide: APP_PIPE, useClass: CustomZodValidationPipe }
```

- Zod 4 dùng `error.issues` (không còn `error.errors`).
- `issue.path` là mảng như `['items', 0, 'name']`; `join('.')` biến thành `items.0.name` để frontend map vào ô nhập.
- `nestjs-zod` v5 không còn export class `ZodValidationPipe`; dùng `createZodValidationPipe` rồi đăng ký bằng `APP_PIPE`.

## 4. Serialization response

```ts
import { ZodResponse } from 'nestjs-zod'

@ZodResponse({ type: HealthResponseDto })
@Get('health')
getHealth(): HealthResponse {
  return this.healthService.get()
}
```

- `ZodSerializerInterceptor` parse dữ liệu handler trả về theo response schema và chỉ giữ field có trong schema.
- `@ZodResponse({ type: DTO })` vừa serialize vừa ràng buộc kiểu trả về lúc compile; ưu tiên dùng. `@ZodSerializerDto` cũ vẫn chạy nhưng không ràng buộc chặt kiểu.
- Field nhạy cảm (`password`, `totpSecret`, token hash) không được có trong response schema.
- Serialization lỗi xảy ra **sau** khi service đã chạy, có thể đã ghi DB: log đầy đủ `ZodSerializationException` (xem [Exception và logging](./pattern-nestjs-errors-and-logging.md)). `exception.getZodError()` trả `unknown`; phải kiểm tra `instanceof ZodError` trước khi đọc `message`.

## 5. Zod 4, `nestjs-zod` 5 và ngày giờ

| Thay đổi        | Cách cũ                        | Cách mới                                                 |
| --------------- | ------------------------------ | -------------------------------------------------------- |
| Swagger         | `patchNestjsSwagger()`         | `cleanupOpenApiDoc(document)`                            |
| Lỗi Zod         | `error.errors`                 | `error.issues`                                           |
| Validation pipe | class `ZodValidationPipe`      | `createZodValidationPipe({ createValidationException })` |
| Response        | `@ZodSerializeDto(DTO)`        | `@ZodResponse({ type: DTO })`                            |
| Email           | `z.string().email()`           | `z.email()`                                              |
| Ngày giờ        | `z.date()` / `z.coerce.date()` | `z.iso.datetime()` hoặc schema riêng                     |

- `toJSONSchema()` của Zod 4 không biểu diễn tốt `z.date()` khi sinh Swagger; vì vậy schema response thường dùng ISO string.
- Prisma trả `Date`, còn schema ISO string nhận `string`: dùng `DateTimeSchema` nhận ISO và output `Date` kèm `JsonSerializeInterceptor` chuyển `Date` sang ISO trước `ZodSerializerInterceptor`.
- Đừng trộn nhiều cách serialize trong cùng project (`DateTimeSchema`, `@Serialize`, `JSON.stringify` thủ công) vì dễ so sánh `Date` với string sai. Sau khi serialize, giá trị là string; cần tính toán thì `new Date(value)`.

## 6. Checklist

- [ ] Body schema `.strict()`; response schema không strict.
- [ ] Field nhạy cảm không có trong response schema.
- [ ] Schema ngày giờ thống nhất (`z.iso.datetime()` hoặc `DateTimeSchema`).
- [ ] Query string đã `z.coerce`/`z.preprocess`.
- [ ] Filter đã log `ZodSerializationException`; nâng `zod`/`nestjs-zod` chạy lại test.

## 7. Liên quan

- [Request lifecycle và decorator](./concept-nestjs-request-lifecycle.md)
- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
- [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md)
