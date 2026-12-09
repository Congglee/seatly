---
id: monorepo-scaffold
title: Scaffold monorepo cho Seatly
status: active
created: 2026-12-09
updated: 2026-12-09
next_action: Review scaffold; chạy dev server và kiểm tra /health nếu được đồng ý.
blockers: []
risk: medium
---

# Scaffold monorepo cho Seatly

## Goal

Tạo monorepo chạy được với pnpm + Turborepo, gồm `apps/web` (Next.js), `apps/api` (NestJS), `packages/shared` (type và contract), health check, lint/typecheck/build và CI skeleton. Task dừng trước schema và domain code.

## Scope

In scope:

- Chốt version major tech stack và runtime.
- Root workspace: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.npmrc`, `.node-version`, `.gitignore`.
- `apps/web`: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui baseline trong app.
- `apps/api`: NestJS, TypeScript, `GET /health`.
- `packages/shared`: type/contract mẫu, nối bằng `workspace:*`.
- Turbo pipeline cho `dev`, `build`, `lint`, `typecheck`, `test`.
- GitHub Actions CI skeleton: install, lint, typecheck, build.
- Verify install, lint, typecheck, build; chạy dev server khi có xác nhận.

Out of scope:

- Prisma, schema, migration và seed.
- Auth, domain module và business rule.
- Tách `packages/ui`; shadcn/ui đặt trong `apps/web` cho MVP.
- UI polish, E2E, deploy và push remote.

## Status

- Done: Đã chốt Node 24.19.0, pnpm 11.5.0, Next.js 15.5.29, NestJS 11.2.12, `nestjs-zod` 5.6.0, Zod 4.6.7, TypeScript 5.9.3 và shadcn preset `radix`; đã tạo root workspace, `apps/web`, `apps/api`, `packages/shared`, lint/prettier và CI skeleton; build, lint, typecheck, test đều pass.
- In progress: Review scaffold và chạy dev server/health check nếu được đồng ý.
- Pending: Chốt phạm vi tham chiếu cho các phần tiếp theo.

## Decisions

Đã chốt toàn bộ stack.

| Thành phần        | Đề xuất        | Ghi chú                                                                   |
| ----------------- | -------------- | ------------------------------------------------------------------------- |
| Node.js           | 24.19.0        | Đã chốt. LTS, đã có trên máy; Next 15, Nest 11 và pnpm 11 đều hỗ trợ      |
| pnpm              | 11.5.0         | Đã chốt. Đã cài và đã thử; pnpm 12.28.0 là latest nhưng cần upgrade riêng |
| Turborepo         | 2.11.14        | Latest stable tại thời điểm khảo sát                                      |
| Next.js           | 15.5.29        | Đã chốt. Chọn vì quen Next 15; tránh thay đổi lớn từ 16                   |
| React / React DOM | 19.3.1         | Next 15 peer hỗ trợ `^19`                                                 |
| TypeScript        | 5.9.3          | Đã chốt. Khớp Nest 11 và Next 15; tránh TS 6/7                            |
| NestJS            | 11.2.12        | Đã chốt. Bản mới nhất mà `nestjs-zod@5.6.0` hỗ trợ; Nest 12 chưa có peer  |
| `@nestjs/cli`     | 11.0.24        | CLI mới nhất của Nest 11                                                  |
| `@nestjs/swagger` | 11.4.8         | Khớp Nest 11 và peer của `nestjs-zod@5.6.0`                               |
| `nestjs-zod`      | 5.6.0          | Đã chốt. Hỗ trợ Zod 3.25+ và 4; peer Nest 10/11                           |
| Tailwind CSS      | 4.3.5          | Latest stable; shadcn/ui hỗ trợ Tailwind v4                               |
| shadcn CLI        | 4.24.1         | Đã chốt. Dùng preset `radix` trong `apps/web`                             |
| Zod               | 4.6.7          | Đã chốt. Dùng cho shared contract                                         |
| Prisma            | 7.10.1 (defer) | Stable; latest 8.0.0-rc.42 là RC; chưa làm schema                         |
| ESLint            | 9.39.5         | Next 15 peer chỉ hỗ trợ ESLint 7/8/9                                      |
| Vitest            | 5.1.2          | Đề xuất cho test skeleton; Nest starter dùng 4.1.2                        |

Ghi chú:

- TypeScript 5.9.3 khớp Nest 11 CLI và Next 15; TS 6/7 thêm rủi ro cho lint và decorators.
- Nest 12.6.3 là latest, nhưng `nestjs-zod@5.6.0` chỉ khai báo peer `@nestjs/common ^10 || ^11`; vì vậy chọn Nest 11.2.12.
- Prisma không nằm trong scaffold; version chỉ ghi để tránh cài nhầm bản RC khi làm schema sau.
- shadcn/ui không phải dependency runtime; version ở đây là CLI. Đã chốt preset `radix` cho MVP; `base-nova` vẫn tương thích nếu đổi sau.
- pnpm 11.5.0 cần Node >=22.13. Máy đang mặc định Node 20.19.0 nên phải chuyển runtime trước khi chạy lệnh.

## Risks and recovery

- Risk: Node mặc định 20.19.0 làm pnpm 11 lỗi `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`.
  - Mitigation: dùng Node 24.19.0 cho phiên scaffold, thêm `.node-version` và `engines`.
  - Recovery: quay lại Node 22 nếu Node 24 có vấn đề với một tool cụ thể.
- Risk: TypeScript 6/7 gây lệch với Nest 11, Next 15 hoặc ESLint.
  - Mitigation: pin TypeScript 5.9.3 trong toàn workspace.
  - Recovery: chỉ nâng TS sau khi Nest, Next và lint stack hỗ trợ cùng lúc.
- Risk: Nest 12 không nằm trong peer range của `nestjs-zod@5.6.0`.
  - Mitigation: dùng Nest 11.2.12; nếu cần Nest 12 thì đổi hướng validation sang custom Zod pipe hoặc chờ `nestjs-zod` hỗ trợ.
- Risk: Zod 4 làm thay đổi date serialization và OpenAPI.
  - Mitigation: thử `z.codec` hoặc `DateTimeSchema` sạch; test request/response và Swagger trước khi nhân rộng.
- Risk: shadcn monorepo layout tạo thêm package không cần thiết.
  - Mitigation: đặt shadcn trong `apps/web`; chỉ tách `packages/ui` khi có frontend thứ hai.
- Risk: Prisma 8 RC bị cài nhầm khi làm schema.
  - Mitigation: defer Prisma; khi làm schema dùng 7.10.1 stable.
- Risk: pnpm 12 mới hơn bản đang cài.
  - Mitigation: bắt đầu với 11.5.0 đã kiểm chứng; nâng pnpm sau khi scaffold ổn định.

## Artifact index

| File                                                              | Type       | Date       | Notes                                     |
| ----------------------------------------------------------------- | ---------- | ---------- | ----------------------------------------- |
| `monorepo-scaffold.md`                                            | Task entry | 2026-12-09 | Task hiện tại                             |
| `../../../knowledge/architecture/architecture-workspace-map.md`   | Knowledge  | 2026-12-09 | Bản đồ root workspace và vai trò từng mục |
| `../../../research/analysis-monorepo-microservices-2026-12-09.md` | Research   | 2026-12-09 | Nền khái niệm monorepo/microservices      |
| `../../../research/analysis-package-managers-2026-12-09.md`       | Research   | 2026-12-09 | So sánh package manager                   |
| `../../../research/analysis-turborepo-2026-12-09.md`              | Research   | 2026-12-09 | Vai trò và giới hạn Turborepo             |

## Validation and proof

| Claim                              | Proof                                            | Observed result                         |
| ---------------------------------- | ------------------------------------------------ | --------------------------------------- |
| Task folder và dashboard nhất quán | `TASKS.md` có dòng active; `zen doctor --strict` | Pass ngày 2026-12-09                    |
| Version tương thích                | Peer dependency, npm registry và cài đặt thực tế | Đã cài Nest 11 + `nestjs-zod` 5 + Zod 4 |
| Root workspace install             | `pnpm install`                                   | Pass                                    |
| Build                              | `pnpm build`                                     | Pass, 3 task                            |
| Lint                               | `pnpm lint`                                      | Pass, 3 task                            |
| Typecheck                          | `pnpm typecheck`                                 | Pass, 4 task                            |
| Test                               | `pnpm test`                                      | Pass, 1 test                            |
| E2E health endpoint                | `pnpm --filter @seatly/api test:e2e`             | Pass, 1 test                            |
| Dev server và health               | `pnpm dev`, `GET /health`                        | Not run                                 |

- Not run: dev server và CI trên GitHub.

## Links

- Knowledge: [Roadmap triển khai](../../../knowledge/roadmap-implementation.md)
- Research:
  - [Monorepo và microservices](../../../research/analysis-monorepo-microservices-2026-12-09.md)
  - [Package manager](../../../research/analysis-package-managers-2026-12-09.md)
  - [Turborepo](../../../research/analysis-turborepo-2026-12-09.md)
- External:
  - https://ui.shadcn.com/docs/monorepo
  - https://nextjs.org/docs/app/api-reference/config/typescript

## Status history

| Date       | From   | To     | Reason                                                                             |
| ---------- | ------ | ------ | ---------------------------------------------------------------------------------- |
| 2026-12-09 | none   | active | Bắt đầu scaffold; việc đầu tiên là chốt version tech stack                         |
| 2026-12-09 | active | active | Stack đã chốt; root workspace và app scaffold xong; build/lint/typecheck/test pass |

## Result

Root workspace và app scaffold đã tạo; build, lint, typecheck, unit test và E2E health pass. Dev server chưa chạy. Chưa commit.

## Close checklist

- [ ] Goal và outcome được ghi.
- [ ] Material claims được phân loại.
- [ ] Completion proof khớp claim và được link, hoặc ghi rõ `not run`.
- [ ] Missing capabilities và unknowns được ghi.
- [ ] Delivery status được ghi.
- [ ] Open issues và residual risks được liệt kê.
- [ ] Handoff nếu session khác tiếp tục.
- [ ] Knowledge, research và shared resources liên quan được link.
- [ ] Task được chuyển đúng status folder.
- [ ] `TASKS.md` được cập nhật.
