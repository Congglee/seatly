---
title: Tổ chức packages trong monorepo Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Tổ chức packages trong monorepo Seatly

> TL;DR: `apps/*` là các artifact chạy và deploy độc lập, còn `packages/*` là module được tiêu thụ qua `workspace:*`. Chỉ tách package khi có nhu cầu dùng chung thật sự, biên giới dependency rõ ràng hoặc cần test/ownership độc lập. Với Seatly hiện tại, giữ `packages/shared` làm nơi chứa contracts và tiện ích thuần; chưa cần tách `ui`, `db` hay adapter.

## 1. Ranh giới `apps/` và `packages/`

- `apps/api` (NestJS) và `apps/web` (Next.js) là hai app deploy độc lập; `pnpm-workspace.yaml` khai báo cả `apps/*` và `packages/*`.
- `packages/*` là các module được app hoặc package khác tiêu thụ qua `workspace:*`, không tự deploy.
- Hiện `packages/shared` chứa Zod schema/type/enum cho health, auth, accounts, menu, tables, sessions/tabs thanh toán, orders, realtime, service-requests, checkout, cashier-shifts, reconciliation, reports, audit, limits và uploads; build bằng `tsc` ra `dist/`; `apps/api` và `apps/web` đều khai báo dependency `workspace:*` (web dùng qua `transpilePackages`).
- Turbo đã cấu hình `dependsOn: ["^build"]`, nên package phải build trước app dùng nó.

Một package đáng được tách khi có ít nhất một lý do:

- được dùng bởi từ hai chỗ trở lên;
- có biên giới hoặc dependency riêng (adapter, SDK, config, client);
- cần test hoặc ownership độc lập.

## 2. Các nhóm package thường gặp

Bảng dưới đây cho biết mục đích từng nhóm package và mức độ phù hợp với Seatly hiện tại.

| Nhóm package                                      | Mục đích                                                                                                                                                                                                                                                                                                                               | Với Seatly hiện tại                                                                                                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts` / `shared`                            | Zod schemas, DTO types, enums, error codes, constants, pure helpers dùng chung API ↔ web Đã dùng: `packages/shared` (với `zod@4.6.7`) chứa schema/type/enum cho các module M1–M5, accounts, cashier-shifts, reconciliation và uploads; khi lớn lên có thể tách `packages/contracts` cho schema/DTO và giữ `shared` cho tiện ích thuần. |
| `config` / `eslint-config` / `tsconfig`           | Chia sẻ cấu hình ESLint, TypeScript, Prettier, PostCSS/Tailwind                                                                                                                                                                                                                                                                        | Chỉ tách khi có thêm package/app khiến `apps/api/eslint.config.mjs` và `apps/web/eslint.config.mjs` lặp lại đáng kể; hiện root `tsconfig.base.json` + `.prettierrc` đã đủ cho hai app. |
| `ui` / design system                              | Component React dùng chung giữa nhiều frontend                                                                                                                                                                                                                                                                                         | Chưa nên tách: chỉ có một web app, `components/ui` đang là port customized gắn với Next/Tailwind v4/shadcn CLI. Chỉ cân nhắc khi có frontend thứ hai (guest PWA, admin app...).        |
| `db` / `prisma`                                   | Prisma schema, migrations, generated client dùng chung                                                                                                                                                                                                                                                                                 | Chưa nên tách: chỉ `apps/api` truy cập DB; giữ ở `apps/api/prisma`. Tách khi có worker/CLI/service khác cần DB.                                                                        |
| `api-client` / `sdk`                              | Client gọi API có type cho các consumer khác                                                                                                                                                                                                                                                                                           | Chưa cần vì web đang gọi qua Next.js BFF same-origin. Có thể thêm khi có mobile/script/e2e cần gọi trực tiếp API.                                                                      |
| `domain` / `core`                                 | Business rules thuần không phụ thuộc Nest/Prisma (state machine món, tính bill, quota, due time...)                                                                                                                                                                                                                                    | Có thể tách một phần khi logic cần dùng ở cả API và web, hoặc để test độc lập; không biến nó thành nơi chứa code NestJS.                                                               |
| `testing` / fixtures                              | Factory, seed fixture, test utils dùng chung                                                                                                                                                                                                                                                                                           | Chỉ tạo khi API test, web E2E/script cần dùng chung bộ fixture.                                                                                                                        |
| Adapter/integration (`payment-*`, `storage-*`...) | Tích hợp bên ngoài có thể thay thế                                                                                                                                                                                                                                                                                                     | Chưa tách package: VietQR/SePay (`routes/checkout`, `routes/sepay`), UploadThing (`routes/uploads`) và Resend (`shared/services/email.service.tsx`) hiện nằm trong `apps/api`.         |

### Ví dụ tham khảo: t3code

Repo công khai [pingdotgg/t3code](https://github.com/pingdotgg/t3code/tree/main/packages) có nhiều package như `contracts`, `shared`, `client-runtime`, `provider-*`, `source-control-*`, `issue-tracker-*`, `secret-provider-*`, `ssh`, `tailscale`, `*-testing`. Các package này tồn tại vì sản phẩm có nhiều app/runtime và lớp tích hợp/thích nghi (adapter) độc lập, không phải mẫu số lượng package để copy cho Seatly.

## 3. Nguyên tắc tổ chức

- Phụ thuộc một chiều: `apps/*` → `packages/*`; package không import ngược vào app và không tạo vòng phụ thuộc giữa các package.
- Tên package theo `@seatly/<tên>`, để `private: true` nếu không publish, khai báo rõ `exports`/`main`/`types`.
- Package build bằng `tsc` ra `dist` như `packages/shared`; Turbo đã có `dependsOn: ["^build"]` để build đúng thứ tự.
- Không tách package chỉ vì muốn thư mục gọn: mỗi package thêm chi phí cấu hình, build và version. Với MVP solo, giữ `packages/shared` (có thể thêm `packages/config` khi cần) là đủ.
- `packages/shared` đã có `zod@4.6.7`: nếu muốn dùng zod cho form và validation, đặt schema/contract dùng chung ở đây thay vì mỗi app tự định nghĩa lại; web đã cài `@hookform/resolvers` để dùng `zodResolver`.

## 4. Authority

- Hiện trạng `apps/`, `packages/shared`, `pnpm-workspace.yaml`, `turbo.json`, dependency `zod` và `@hookform/resolvers` được quan sát từ repo ngày 2026-12-27 (Observed).
- Các đề xuất tổ chức package là hướng dẫn kiến trúc cho các phase sau, chưa phải quyết định đã chốt; việc tạo package mới cần quyết định riêng khi có nhu cầu cụ thể.

## 5. Liên kết

- [Bản đồ workspace gốc Seatly](architecture-workspace-map.md)
- [Lộ trình triển khai](../product/roadmap-implementation.md)
