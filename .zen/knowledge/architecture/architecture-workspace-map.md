---
title: Bản đồ workspace gốc Seatly
type: knowledge
status: active
updated: 2026-12-18
last_verified: 2026-12-16
---

# Bản đồ workspace gốc Seatly

> TL;DR: Root workspace là monorepo pnpm + Turborepo. `apps/` chứa app chạy được, `packages/` chứa code dùng chung, `.zen/` là knowledge base; phần còn lại là cấu hình, CI và thư mục sinh tự động.

## Cây thư mục

```text
seatly/
├── apps/
│   ├── api/          # NestJS API, cổng 8080
│   └── web/          # Next.js web, cổng 3000
├── packages/
│   └── shared/       # Zod schema và type dùng chung
├── eslint-rules/     # Custom ESLint rules
├── .github/          # GitHub Actions CI
├── .zen/             # Project knowledge base
├── AGENTS.md
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── turbo.json
├── tsconfig.base.json
├── .editorconfig
├── .gitignore
├── .node-version
├── .npmrc
├── .prettierrc
├── .prettierignore
├── .git/             # Git metadata
├── node_modules/     # Generated, ignored
└── .turbo/           # Generated, ignored
```

## Vai trò từng mục

### App và package

| Mục                | Vai trò                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `apps/`            | Chứa các app deploy độc lập; hiện có `api` và `web`.                                                                    |
| `apps/api/`        | NestJS 11 API, cổng 8080; bật CORS, Swagger tại `/docs`; có `GET /health`, unit test và E2E test.                       |
| `apps/web/`        | Next.js 15 App Router, cổng 3000; Tailwind 4 + shadcn `radix-nova`; trang chủ gọi `/health` của API.                    |
| `packages/`        | Chứa thư viện dùng chung giữa các app.                                                                                  |
| `packages/shared/` | Zod schema `healthResponseSchema` và type `HealthResponse`; build ra `dist/`; được API và web dùng qua `workspace:*`.   |
| `eslint-rules/`    | Ba custom rule: `multiline-object`, `no-blank-lines-in-object`, `no-vietnamese-comments`; API dùng trong ESLint config. |

### Knowledge base và CI

| Mục         | Vai trò                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.zen/`     | Project knowledge base; đọc `.zen/AGENTS.md` và `.zen/INDEX.md` trước. Chứa knowledge, research, tasks, shared, evidence, archive.                                                           |
| `AGENTS.md` | Entrypoint cho agent; chỉ dẫn đọc `.zen/AGENTS.md`.                                                                                                                                          |
| `.github/`  | GitHub Actions; `workflows/ci.yml` chạy install, generate Prisma client, lint, typecheck, test, build trên Node 24.19.0 + pnpm 11.5.0 cho push lên `dev`, `staging`, `main` và pull request. |

### Cấu hình gốc

| Mục                   | Vai trò                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`        | Manifest gốc; scripts `dev`, `build`, `lint`, `typecheck`, `test`, `format`, `format:check`; ghim pnpm 11.5.0 và Node >=24.19.0.                   |
| `pnpm-workspace.yaml` | Khai báo workspace `apps/*`, `packages/*`; `allowBuilds` cho `@parcel/watcher`, chặn `@scarf/scarf`.                                               |
| `pnpm-lock.yaml`      | Lockfile của pnpm; commit và không sửa tay.                                                                                                        |
| `turbo.json`          | Task graph của Turborepo: `build`, `lint`, `typecheck`, `test`, `dev`; cache output build, `dev` không cache.                                      |
| `tsconfig.base.json`  | TypeScript base cho package dùng chung (ES2022, `strict`, `isolatedModules`); hiện `packages/shared` extends file này. `apps/*` có tsconfig riêng. |
| `.editorconfig`       | Quy ước indent 2 spaces.                                                                                                                           |
| `.gitignore`          | Bỏ qua dependencies, build output, `.turbo`, env, logs, editor, `*.tsbuildinfo`, Prisma db, upload.                                                |
| `.node-version`       | Ghim Node 24.19.0.                                                                                                                                 |
| `.npmrc`              | Đặt `strict-peer-dependencies=false` để pnpm không chặn cài khi peer mismatch.                                                                     |
| `.prettierrc`         | Prettier style: single quote, no semicolon, trailing comma, 2 spaces, print width 120, `objectWrap: preserve`.                                     |
| `.prettierignore`     | Bỏ qua `node_modules`, build output, `.turbo`, coverage, lockfile, `apps/web/next-env.d.ts`; không chặn `.zen/**/*.md`.                            |

### Thư mục sinh tự động

| Mục             | Vai trò                                                    |
| --------------- | ---------------------------------------------------------- |
| `.git/`         | Metadata Git; không sửa trực tiếp.                         |
| `node_modules/` | Dependencies đã cài; sinh bởi pnpm, đã ignore.             |
| `.turbo/`       | Cache và log local của Turborepo; sinh tự động, đã ignore. |

## Ghi chú

- Đây là ảnh chụp cấu trúc root ngày 2026-12-09, không phải catalog đầy đủ của `.zen`; xem [INDEX.md](../../INDEX.md) cho zone và quy tắc đặt tài liệu.
- Định hướng tổ chức và tiêu chí tách package mới: [Tổ chức packages trong monorepo Seatly](architecture-monorepo-packages.md).
- Root `README.md` và `LICENSE` chưa có; cần bổ sung trước khi public.
- Khi thêm hoặc bớt mục ở root, cập nhật tài liệu này.

## Authority

Mô tả dựa trên các file cấu hình root và `package.json` của từng workspace tại thời điểm `last_verified`. Đây là hiện trạng scaffold, không phải quyết định kiến trúc mới.
