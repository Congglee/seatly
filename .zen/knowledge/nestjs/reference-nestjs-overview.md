---
title: Bộ tài liệu tham khảo NestJS cho Seatly
type: knowledge
status: active
updated: 2026-12-27
---

# Bộ tài liệu tham khảo NestJS cho Seatly

> TL;DR: Đây là điểm bắt đầu của bộ tài liệu NestJS trong `.zen/knowledge/nestjs/`. Mỗi bài đi thẳng vào một chủ đề, có ví dụ ngắn, lỗi thường gặp và link liên quan. Nắm hai bài nền tảng trước, sau đó đọc theo nhu cầu.

## 1. Bộ tài liệu này dùng để làm gì

- Phục vụ phát triển `apps/api` của Seatly và học NestJS từ nền Node.js/Express.
- Giữ kiến thức framework dùng chung và mẫu tích hợp Seatly đang dùng: NestJS + Express, `nestjs-zod`, Prisma/Neon, Pino, Swagger, Helmet, `@nestjs/throttler`, Socket.IO, UploadThing, Resend + React Email.
- Không chứa chi tiết nghiệp vụ của dự án mẫu, tên codebase tham chiếu, đường dẫn tuyệt đối hay secret.

## 2. Seatly đang dùng gì (Observed, 2026-12-27)

- NestJS `11.2.12` với Express adapter; Node `24.19.0`, pnpm `11.5.0`, TypeScript `5.9.3`.
- `nestjs-zod` `5.6.0` + Zod `4.6.7`, Prisma `7.10.1` + Neon, Pino, Swagger, Helmet, `@nestjs/throttler`, Socket.IO, UploadThing, Resend.
- Route mặc định private qua global `AuthenticationGuard`; route công khai phải gắn `@IsPublic()`. Validation trả 422, response được lọc theo Zod schema.
- Các module nghiệp vụ M1–M5 và multi-tab đã có trong code: auth/tenant, accounts, menu/tables/sessions + bill tabs, orders/kitchen + realtime, service requests, checkout/VietQR, SePay, cashier shifts, reconciliation, reports, audit, limits, uploads; các endpoint tab/checkout/QR/settlement theo tab đã được bổ sung theo `D-047`.

## 3. Bản đồ tài liệu

| Nhóm                | Tài liệu                                                                                                                                                                              | Khi nào xem                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Nền tảng            | [Kiến trúc module, DI và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)                                                                                                     | Mới làm quen NestJS, thêm module/provider             |
| Nền tảng            | [Request lifecycle và decorator](./concept-nestjs-request-lifecycle.md)                                                                                                               | Chọn đúng chỗ đặt guard/pipe/interceptor/filter       |
| API và dữ liệu      | [Validation và serialization](./pattern-nestjs-validation-and-serialization.md), [Prisma và migrations](./pattern-nestjs-prisma-data-access.md)                                       | Viết DTO/schema, query, transaction, migration        |
| API và dữ liệu      | [Race condition và lock](./pattern-nestjs-concurrency-and-locking.md), [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)                                                  | Xử lý ghi đồng thời, job nền, cron, cache             |
| Auth và bảo mật     | [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md), [Authentication](./pattern-nestjs-authentication.md)                                                             | JWT/refresh token, private-by-default, ownership      |
| Auth và bảo mật     | [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md), [Upload file](./pattern-nestjs-file-uploads.md)                                                                    | Cấu hình `main.ts`, upload ảnh/asset                  |
| Lỗi, realtime, test | [Exception và logging](./pattern-nestjs-errors-and-logging.md), [WebSocket gateway](./pattern-nestjs-websockets.md), [Testing và quality gate](./guide-nestjs-testing-and-quality.md) | Map lỗi, log, Socket.IO, chạy kiểm tra trước khi xong |

Mỗi bài tự chứa; chỉ cần mở các link "Liên quan" khi cần đào sâu.

## 4. Quy ước biên soạn

- Cập nhật trực tiếp khi framework hoặc quy ước Seatly đổi; không thêm audit/dated research vào đây.
- Thêm tài liệu mới vào `nestjs/`: giữ tên `<type>-<slug>.md`, frontmatter tối thiểu (`title`, `type: knowledge`, `status: active`, `updated`) và bổ sung vào bảng ở mục 3.
- Hành vi framework là kiến thức tham chiếu; cấu hình Seatly ghi rõ **Observed**; điểm chưa kiểm chứng ghi **Unknown**.

## 5. Liên quan

- [Bản đồ workspace Seatly](../architecture/architecture-workspace-map.md)
- [Lộ trình triển khai Seatly](../product/roadmap-implementation.md)
- [Thuật ngữ kỹ thuật](../glossary/glossary-engineering.md)
- [Bộ tài liệu tham khảo Next.js cho Seatly](../nextjs/reference-nextjs-overview.md)
