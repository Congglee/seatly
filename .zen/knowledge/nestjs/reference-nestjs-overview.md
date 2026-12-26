---
title: Bộ tài liệu tham khảo NestJS cho Seatly
type: knowledge
status: active
updated: 2026-12-26
---

# Bộ tài liệu tham khảo NestJS cho Seatly

> TL;DR: Đây là điểm bắt đầu của bộ tài liệu NestJS trong `.zen/knowledge/nestjs/`. Nội dung được lọc từ ghi chú học tập cá nhân về NestJS, bỏ chi tiết nghiệp vụ thương mại điện tử và các phần không dùng ở Seatly, rồi tổng hợp thành kiến thức framework dùng chung: kiến trúc, request lifecycle, validation, auth, lỗi/logging, Prisma, locking, queue/cache, WebSocket, upload, bảo mật HTTP và testing. Đọc theo thứ tự gợi ý ở mục 3.

## 1. Mục đích và phạm vi

Bộ tài liệu phục vụ việc phát triển `apps/api` của Seatly và việc học NestJS từ nền Node.js/Express. Nội dung chỉ giữ kiến thức có thể tái sử dụng cho dự án khác:

- Kiến thức về NestJS: module, DI, lifecycle, guard, interceptor, pipe, filter, decorator, gateway, queue, cache, logging.
- Mẫu tích hợp công cụ Seatly đang dùng: Zod/nestjs-zod, Prisma/PostgreSQL/Neon, Pino, Swagger, Helmet, `@nestjs/throttler`, Socket.IO, UploadThing, Resend + React Email; BullMQ/Redis chỉ là tài liệu tham chiếu, chưa dùng trong Seatly.
- Quy ước kỹ thuật rút ra từ thực hành, không gắn với một domain cụ thể.

Không đưa vào bộ này:

- Chi tiết nghiệp vụ của một dự án bán hàng mẫu (sản phẩm, giỏ hàng, đơn hàng, cổng thanh toán, ví điện tử, đa ngôn ngữ).
- Tên codebase tham chiếu nội bộ, đường dẫn tuyệt đối, session ID hoặc thông tin máy cá nhân (theo `.zen/AGENTS.md` §8.1).
- Nội dung đã có ở nhóm tài liệu khác của Seatly: schema 23 bảng nằm ở [architecture/database](../architecture/database/schema-overview.md), lộ trình ở [roadmap-implementation.md](../roadmap-implementation.md), bối cảnh sản phẩm ở [domain/context-seatly-business.md](../domain/context-seatly-business.md).

## 2. Bối cảnh Seatly liên quan

Các dữ kiện dưới đây là **Authoritative** (đã chốt trong quyết định/task của dự án) hoặc **Observed** (đang có trong code):

- Backend dùng **NestJS** thay cho định hướng Fastify cũ; HTTP adapter là **Express** (`@nestjs/platform-express`). Fastify từng được cân nhắc nhưng bị loại vì lệch mẫu ở upload, middleware và test, đồng thời không cần thiết ở quy mô đồ án.
- Monorepo `pnpm` + `Turborepo` với `apps/api` (NestJS), `apps/web` (Next.js), `packages/shared` (Zod contract dùng chung).
- Stack API đang ghim: NestJS `11.2.12`, `nestjs-zod` `5.6.0`, Zod `4.6.7`, TypeScript `5.9.3`, Node `24.19.0`, pnpm `11.5.0`.
- `apps/api` hiện có `GET /health`, Swagger tại `/docs`, Helmet, `@nestjs/throttler`, Pino logging, Pino buffer log, global `APP_PIPE`/`APP_INTERCEPTOR`/`APP_FILTER`/`APP_GUARD`, custom validation pipe trả 422, `JsonSerializeInterceptor`, `ZodSerializerInterceptor`, `AuthenticationGuard` mặc định private và `@IsPublic()` cho route công khai.
- Cập nhật 2026-12-26: `apps/api` đã có Prisma/Neon, auth/tenant, accounts, menu/tables/sessions, orders/kitchen + Socket.IO, service-requests, checkout/VietQR, SePay webhook + đối soát giao dịch, cashier-shifts, reports, audit, limits, uploads (UploadThing) và `EmailService` (Resend) + template `OtpEmail`; các module này là hiện trạng Observed, các tài liệu dưới đây giải thích pattern tương ứng.
- Seatly chưa có nhu cầu đa ngôn ngữ nên bộ tài liệu không gồm phần đa ngôn ngữ.

Bộ tài liệu cũng phục vụ người viết code quen Node.js/Express: các khái niệm được giải thích từ cách tổ chức module/DI thay vì mặc định đã biết NestJS.

## 3. Lộ trình đọc gợi ý

| Giai đoạn                          | Đọc trước                                                                                                                                 | Mục tiêu                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Làm quen NestJS từ Express         | [Kiến trúc module và DI](./concept-nestjs-architecture-and-di.md), [Request lifecycle](./concept-nestjs-request-lifecycle.md)             | Hiểu module/controller/provider, DI container, thứ tự guard/interceptor/pipe/filter         |
| Làm API đầu tiên                   | [Validation và serialization](./pattern-nestjs-validation-and-serialization.md), [Lỗi và logging](./pattern-nestjs-errors-and-logging.md) | Viết DTO với Zod, lỗi 422, lọc field response, filter/logger                                |
| Làm auth và tenant (M1)            | [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md), [Authentication](./pattern-nestjs-authentication.md)                 | Private-by-default, JWT access/refresh, RBAC, ownership                                     |
| Làm dữ liệu (M0–M4)                | [Prisma và migrations](./pattern-nestjs-prisma-data-access.md), [Concurrency và lock](./pattern-nestjs-concurrency-and-locking.md)        | PrismaService, repository, transaction, migration, race condition                           |
| Làm realtime và tác vụ nền (M3–M4) | [WebSocket](./pattern-nestjs-websockets.md), [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)                                | Gateway/room/adapter, BullMQ producer–consumer, cron, cache                                 |
| Làm media/asset                    | [Upload file](./pattern-nestjs-file-uploads.md)                                                                                           | Multer, UploadThing `UTApi` (hiện trạng Seatly), validate file, static asset, presigned URL |
| Trước khi release                  | [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md), [Testing và quality gate](./guide-nestjs-testing-and-quality.md)       | Tài liệu API, bảo mật HTTP, test và chuỗi kiểm tra                                          |

Không bắt buộc đọc tuyến tính; mỗi tài liệu tự chứa và chỉ link sang tài liệu liên quan khi cần.

## 4. Bản đồ tài liệu

Bảng dưới đây trả lời câu hỏi "cần xem tài liệu nào cho việc gì".

| Tài liệu                                                                                           | Trả lời câu hỏi                                                                                                                      |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [concept-nestjs-architecture-and-di.md](./concept-nestjs-architecture-and-di.md)                   | Module, provider, DI, `SharedModule`, lifecycle hook, cấu trúc thư mục, validate env                                                 |
| [concept-nestjs-request-lifecycle.md](./concept-nestjs-request-lifecycle.md)                       | Thứ tự middleware → guard → interceptor → pipe → controller → filter; cách dùng `ExecutionContext`, metadata, custom param decorator |
| [pattern-nestjs-validation-and-serialization.md](./pattern-nestjs-validation-and-serialization.md) | Zod schema/DTO, custom pipe 422, `ZodSerializerInterceptor`, `ZodResponse`, breaking change Zod v4/nestjs-zod v5                     |
| [pattern-nestjs-guards-and-authorization.md](./pattern-nestjs-guards-and-authorization.md)         | `@Auth`/`@IsPublic`, global `AuthenticationGuard` AND/OR, permission guard, cache permission, API key guard, ownership               |
| [pattern-nestjs-authentication.md](./pattern-nestjs-authentication.md)                             | Thiết kế access/refresh token, hashing, login/refresh/logout, OTP qua email (Resend), OAuth2 Google, 2FA TOTP                        |
| [pattern-nestjs-errors-and-logging.md](./pattern-nestjs-errors-and-logging.md)                     | Exception module, `HttpExceptionFilter`, `CatchEverythingFilter`, map lỗi Prisma bằng type predicate, `Logger`, Pino                 |
| [pattern-nestjs-prisma-data-access.md](./pattern-nestjs-prisma-data-access.md)                     | PrismaService, repository, query/filter/pagination, nested write, transaction, raw SQL, schema/migration, partial unique index       |
| [pattern-nestjs-concurrency-and-locking.md](./pattern-nestjs-concurrency-and-locking.md)           | Race condition, pessimistic/optimistic lock, Redlock, idempotency, pitfall transaction                                               |
| [pattern-nestjs-queues-cron-cache.md](./pattern-nestjs-queues-cron-cache.md)                       | BullMQ producer/consumer, delayed job, `@nestjs/schedule` cron, cache-manager và Redis store                                         |
| [pattern-nestjs-websockets.md](./pattern-nestjs-websockets.md)                                     | Gateway, namespace, room, custom adapter, lifecycle, Socket.IO middleware/auth, Redis adapter                                        |
| [pattern-nestjs-file-uploads.md](./pattern-nestjs-file-uploads.md)                                 | Multer/diskStorage, `ParseFilePipe`, UploadThing `UTApi` (Seatly), xoá file tạm, static asset/guard, S3 và presigned URL             |
| [pattern-nestjs-http-hardening.md](./pattern-nestjs-http-hardening.md)                             | Swagger + `cleanupOpenApiDoc`, `@nestjs/throttler` sau proxy, Helmet, thứ tự thiết lập `main.ts`                                     |
| [guide-nestjs-testing-and-quality.md](./guide-nestjs-testing-and-quality.md)                       | Unit/E2E test với Nest, `supertest`, chuỗi lint/format/typecheck/test/verify                                                         |

## 5. Nguyên tắc biên soạn và cập nhật

- Đây là stable knowledge: cập nhật trực tiếp khi framework hoặc quy ước dự án thay đổi; không thêm audit/dated research vào đây.
- Khi thêm tài liệu mới vào thư mục `nestjs/`, giữ tên `<type>-<slug>.md`, frontmatter tối thiểu (`title`, `type: knowledge`, `status: active`, `updated`) và cập nhật bảng ở mục 4 nếu đó là chủ đề mới đáng đọc.
- Không ghi tên codebase tham chiếu, đường dẫn tuyệt đối, session ID hay credential vào tài liệu.
- Phân loại claim khi cần: hành vi framework là **Authoritative** theo tài liệu chính thức; cấu hình Seatly là **Observed** và có thể thay đổi theo code; chi tiết chưa kiểm chứng phải ghi rõ là **Unknown** thay vì đoán.

## 6. Liên quan

- [Bản đồ workspace Seatly](../architecture/architecture-workspace-map.md)
- [Lộ trình triển khai Seatly](../roadmap-implementation.md)
- [Thuật ngữ kỹ thuật](../glossary-engineering.md)
- [Next.js 15/16 runtime reference](../runtime-nextjs-15-16.md)
