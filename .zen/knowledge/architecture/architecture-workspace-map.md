---
title: Bản đồ workspace gốc Seatly
type: knowledge
status: active
updated: 2026-12-20
last_verified: 2026-12-20
---

# Bản đồ workspace gốc Seatly

> TL;DR: Root workspace là monorepo pnpm + Turborepo. `apps/` chứa app chạy được, `packages/` chứa code dùng chung, `.zen/` là knowledge base; phần còn lại là cấu hình, tài liệu sản phẩm/agent, CI và thư mục sinh tự động.

## Cây thư mục

```text
seatly/
├── apps/
│   ├── api/          # NestJS API, cổng 8080, Prisma/Neon, Socket.IO, UploadThing, Resend
│   │   ├── prisma/   # schema.prisma, migrations/, seed.ts, seed.ts --reset
│   │   ├── scripts/  # benchmark-api.ts
│   │   ├── src/      # app module, routes/, shared/, generated/ (ignored)
│   │   └── test/     # 10 suite HTTP/realtime E2E
│   └── web/          # Next.js App Router, cổng 3000, BFF Route Handlers
│       ├── src/      # app/, apis/, components/, constants/, hooks/, lib/, providers/, queries/, schemas/
│       └── tests/    # unit test Node cho realtime connection
├── packages/
│   └── shared/       # Zod schema, type, enum và hằng số dùng chung API ↔ web
├── eslint-rules/     # Custom ESLint rules
├── .github/          # GitHub Actions CI
├── .zen/             # Project knowledge base
├── .agents/          # Project-local agent skills
├── AGENTS.md         # Entrypoint cho agent
├── PRODUCT.md        # Product contract cho UI/agent
├── README.md         # Placeholder mới có tiêu đề; nội dung chạy/demo thuộc M5 còn lại
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── turbo.json
├── tsconfig.base.json
├── .editorconfig / .gitignore / .node-version / .npmrc / .prettierrc / .prettierignore
├── .git/             # Git metadata
├── node_modules/     # Generated, ignored
└── .turbo/           # Generated, ignored
```

## Vai trò từng mục

### App và package

| Mục                | Vai trò                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/`            | Chứa các app deploy độc lập; hiện có `api` và `web`.                                                                                                                                                                                                                                                                                                                                     |
| `apps/api/`        | NestJS 11 API, cổng 8080; CORS, Swagger tại `/docs`, `GET /health`; các module `auth`, `menu`, `tables`, `sessions`, `realtime`, `orders`, `service-requests`, `checkout`, `reports`, `audit`, `limits`, `uploads`; Prisma 7.10.1 + Neon adapter; Socket.IO; UploadThing; `EmailService` dùng Resend + React Email. Có unit test, E2E test, `db:seed`, `db:reset-demo`, `benchmark:api`. |
| `apps/web/`        | Next.js 15.5.29 App Router (React 19.3.1), cổng 3000; Tailwind 4 + shadcn/ui; BFF Route Handlers dưới `/api/*` cho auth và nghiệp vụ (gồm `uploads/images`), Socket.IO client, UploadThing upload component ở form món; các page guest (`/t/[token]`, `/guest/menu`, `/guest/orders`) và staff (`/manage/*`).                                                                            |
| `packages/`        | Chứa thư viện dùng chung giữa các app.                                                                                                                                                                                                                                                                                                                                                   |
| `packages/shared/` | Zod schema, type, enum và hằng số cho health, auth, menu, tables, sessions, orders, realtime, service-requests, checkout, reports, audit, limits, uploads; build ra `dist/`; API và web dùng qua `workspace:*`.                                                                                                                                                                          |
| `eslint-rules/`    | Ba custom rule: `multiline-object`, `no-blank-lines-in-object`, `no-vietnamese-comments`; API dùng trong ESLint config.                                                                                                                                                                                                                                                                  |

### Knowledge base, tài liệu và CI

| Mục          | Vai trò                                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.zen/`      | Project knowledge base; đọc `.zen/AGENTS.md` và `.zen/INDEX.md` trước. Chứa knowledge, research, tasks, shared, evidence, archive.                                                                                  |
| `AGENTS.md`  | Entrypoint cho agent; chỉ dẫn đọc `.zen/AGENTS.md`.                                                                                                                                                                 |
| `PRODUCT.md` | Product/design contract cho UI và agent.                                                                                                                                                                            |
| `README.md`  | Hiện chỉ có tiêu đề `# Seatly`; README đầy đủ (lệnh chạy, seed, tài khoản demo, demo script) là đầu việc còn lại của M5.                                                                                            |
| `.github/`   | GitHub Actions; `workflows/ci.yml` chạy install, generate Prisma client, lint, typecheck, test, build trên Node 24.19.0 + pnpm 11.5.0 cho push lên `dev`, `staging`, `main` và pull request. E2E chưa nằm trong CI. |

### Cấu hình gốc

| Mục                   | Vai trò                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `package.json`        | Manifest gốc; scripts `dev`, `build`, `lint`, `typecheck`, `test`, `format`, `format:check`; ghim pnpm 11.5.0 và Node >=24.19.0.                             |
| `pnpm-workspace.yaml` | Khai báo workspace `apps/*`, `packages/*`; `allowBuilds` cho gói cần build script và chặn `@scarf/scarf`; có `minimumReleaseAgeExclude` cho `resend@6.50.0`. |
| `pnpm-lock.yaml`      | Lockfile của pnpm; commit và không sửa tay.                                                                                                                  |
| `turbo.json`          | Task graph của Turborepo: `build`, `lint`, `typecheck`, `test`, `dev`; cache output build, `dev` không cache.                                                |
| `tsconfig.base.json`  | TypeScript base cho package dùng chung (ES2022, `strict`, `isolatedModules`); `packages/shared` extends file này. `apps/*` có tsconfig riêng.                |
| `.editorconfig`       | Quy ước indent 2 spaces.                                                                                                                                     |
| `.gitignore`          | Bỏ qua dependencies, build output, `.turbo`, env, logs, editor, `*.tsbuildinfo`, Prisma db, upload.                                                          |
| `.node-version`       | Ghim Node 24.19.0.                                                                                                                                           |
| `.npmrc`              | Đặt `strict-peer-dependencies=false` để pnpm không chặn cài khi peer mismatch.                                                                               |
| `.prettierrc`         | Prettier style: single quote, no semicolon, trailing comma, 2 spaces, print width 120, `objectWrap: preserve`.                                               |
| `.prettierignore`     | Bỏ qua `node_modules`, build output, `.turbo`, coverage, lockfile, `apps/web/next-env.d.ts`; không chặn `.zen/**/*.md`.                                      |

### Thư mục sinh tự động

| Mục             | Vai trò                                                    |
| --------------- | ---------------------------------------------------------- |
| `.git/`         | Metadata Git; không sửa trực tiếp.                         |
| `node_modules/` | Dependencies đã cài; sinh bởi pnpm, đã ignore.             |
| `.turbo/`       | Cache và log local của Turborepo; sinh tự động, đã ignore. |

## Ghi chú

- Đây là ảnh chụp cấu trúc root ngày 2026-12-20, không phải catalog đầy đủ của `.zen`; xem [INDEX.md](../../INDEX.md) cho zone và quy tắc đặt tài liệu.
- Định hướng tổ chức và tiêu chí tách package mới: [Tổ chức packages trong monorepo Seatly](architecture-monorepo-packages.md).
- Root `README.md` mới có tiêu đề; `LICENSE` chưa có; nội dung README/demo và đóng gói repo còn thuộc M5.
- Khi thêm hoặc bớt mục ở root, cập nhật tài liệu này.

## Authority

Mô tả dựa trên các file cấu hình root, `package.json`, cấu trúc `apps/`/`packages/` và CI tại thời điểm `last_verified`. Đây là hiện trạng repo, không phải quyết định kiến trúc mới.
