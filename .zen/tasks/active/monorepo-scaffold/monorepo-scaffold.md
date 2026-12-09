---
id: monorepo-scaffold
title: Scaffold monorepo cho Seatly
status: active
created: 2026-12-09
updated: 2026-12-09
next_action: Chốt version tech stack và runtime Node/pnpm trước khi tạo workspace.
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

- Done: Task dossier created; research nền đã có trong `.zen/research/`.
- In progress: Chốt version tech stack.
- Pending: Chốt runtime Node/pnpm, scaffold, verify, CI và commit.

## Decisions

Chưa chốt version. Bảng dưới đây là đề xuất ban đầu để thảo luận.

| Thành phần | Đề xuất | Ghi chú |
| --- | --- | --- |
| Node.js | 24.19.0 | LTS, đã có trên máy; Next 16, Nest 12 và pnpm 11 đều hỗ trợ |
| pnpm | 11.5.0 | Đã cài và đã thử; pnpm 12.28.0 là latest nhưng cần upgrade riêng |
| Turborepo | 2.11.14 | Latest stable tại thời điểm khảo sát |
| Next.js | 16.5.1 | Latest stable; dùng App Router |
| React / React DOM | 19.3.1 | Next 16 peer hỗ trợ `^19` |
| TypeScript | 6.0.3 | Nest 12 dùng `^6.0.2`; `eslint-config-next` yêu cầu `<6.1.0` |
| NestJS | 12.6.3 | Latest stable cho `@nestjs/core`, `common`, `platform-express` |
| `@nestjs/cli` | 12.0.15 | Latest CLI tại thời điểm khảo sát |
| Tailwind CSS | 4.3.5 | Latest stable; shadcn/ui hỗ trợ Tailwind v4 |
| shadcn CLI | 4.24.1 | CLI latest; preset/style chốt khi init |
| Zod | 4.6.7 | Latest stable; dùng cho shared contract |
| Prisma | 7.10.1 (defer) | Stable; latest 8.0.0-rc.42 là RC; chưa làm schema |
| ESLint | 10.16.0 | `eslint-config-next` yêu cầu `>=9`; chốt khi scaffold |
| Vitest | 5.1.2 | Đề xuất cho test skeleton; Nest starter dùng 4.1.2 |

Ghi chú:

- TypeScript 7.0.2 là latest, nhưng `eslint-config-next` và `typescript-eslint` hiện yêu cầu `<6.1.0`; vì vậy đề xuất TS 6.0.3.
- Prisma không nằm trong scaffold; version chỉ ghi để tránh cài nhầm bản RC khi làm schema sau.
- shadcn/ui không phải dependency runtime; version ở đây là CLI. Preset `base-nova` là default hiện tại; `radix` là hướng classic nếu cần.
- pnpm 11.5.0 cần Node >=22.13. Máy đang mặc định Node 20.19.0 nên phải chuyển runtime trước khi chạy lệnh.

## Risks and recovery

- Risk: Node mặc định 20.19.0 làm pnpm 11 lỗi `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`.
  - Mitigation: dùng Node 24.19.0 cho phiên scaffold, thêm `.node-version` và `engines`.
  - Recovery: quay lại Node 22 nếu Node 24 có vấn đề với một tool cụ thể.
- Risk: TypeScript 7 gây lỗi với ESLint hoặc Nest decorators.
  - Mitigation: pin TypeScript 6.0.3 trong toàn workspace.
  - Recovery: nâng lên TS 7 sau khi ecosystem hỗ trợ.
- Risk: shadcn monorepo layout tạo thêm package không cần thiết.
  - Mitigation: đặt shadcn trong `apps/web`; chỉ tách `packages/ui` khi có frontend thứ hai.
- Risk: Prisma 8 RC bị cài nhầm khi làm schema.
  - Mitigation: defer Prisma; khi làm schema dùng 7.10.1 stable.
- Risk: pnpm 12 mới hơn bản đang cài.
  - Mitigation: bắt đầu với 11.5.0 đã kiểm chứng; nâng pnpm sau khi scaffold ổn định.

## Artifact index

| File | Type | Date | Notes |
| --- | --- | --- | --- |
| `monorepo-scaffold.md` | Task entry | 2026-12-09 | Task hiện tại |
| `../../../research/analysis-monorepo-microservices-2026-12-09.md` | Research | 2026-12-09 | Nền khái niệm monorepo/microservices |
| `../../../research/analysis-package-managers-2026-12-09.md` | Research | 2026-12-09 | So sánh package manager |
| `../../../research/analysis-turborepo-2026-12-09.md` | Research | 2026-12-09 | Vai trò và giới hạn Turborepo |

## Validation and proof

| Claim | Proof | Observed result |
| --- | --- | --- |
| Task folder và dashboard nhất quán | `TASKS.md` có dòng active; `zen doctor --strict` | Chưa chạy sau khi tạo |
| Version tương thích | Peer dependency và docs của Next/Nest/ESLint | Đã khảo sát; chưa cài thử |
| Scaffold chạy được | `pnpm install`, `pnpm turbo run lint typecheck build` | Not run |

- Not run: install, build, lint, typecheck, dev server, CI.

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

| Date | From | To | Reason |
| --- | --- | --- | --- |
| 2026-12-09 | none | active | Bắt đầu scaffold; việc đầu tiên là chốt version tech stack |

## Result

Chưa có kết quả implementation. Task mới ở bước chốt version và runtime.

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
