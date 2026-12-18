---
title: Seatly UI migration and environment setup handoff
type: archive
status: archived
updated: 2026-12-10
---

# Handoff: Tiếp nhận handoff dự án Seatly

> **Archive note:** Snapshot của một session làm việc, tạo 2026-12-10 03:13. Nội dung đã được sanitize: không còn session ID, đường dẫn tuyệt đối hay tên codebase tham chiếu nội bộ. Trạng thái hiện tại do git, `TASKS.md` và task entry quyết định; tài liệu này không phải nguồn sự thật.

**Created at:** 2026-12-10 03:13 (local)
**Source environment:** OpenCode
**Content language:** Vietnamese
**Continuation context:** Fresh session / agent khác
**Branch:** `dev` @ `44ac8cf`
**Session title:** `Tiếp nhận handoff dự án Seatly`
**Status:** In progress — monorepo scaffold và bộ UI/theme đã chạy được; toàn bộ thay đổi UI/theme/pnpm còn **chưa commit**; Node hệ thống vẫn là 20.19.0.

## 1. Executive Summary

- Session bắt đầu bằng việc load handoff cũ (`handoff-20261202-0532-tai-cau-truc-du-an-seatly.md`) rồi tiếp tục chuỗi công việc tài liệu `.zen`: sửa sơ đồ use case, viết 11 tài liệu database, glossary, roadmap implementation.
- Sau đó chuyển sang hạ tầng: chốt version stack, scaffold monorepo pnpm + Turborepo + Next.js 15 + NestJS 11, push lên `public`, merge vào `dev`, xoá nhánh `public`.
- Giai đoạn cuối port frontend legacy: dựng lại cấu trúc `apps/web/src`, rà soát 58 package legacy, migrate theme Tailwind/shadcn sang v4 và tích hợp 31 component UI.
- Môi trường local đã sửa xong: `pnpm 11.5.0` chạy được, project dùng Node `24.19.0` qua `devEngines.runtime`, `pnpm install --frozen-lockfile` pass.
- Việc còn treo: commit/push phần UI/theme/pnpm, chạy `next build` hoặc dev server, và quyết định có đổi Node hệ thống sang 24.19.0 bằng nvm hay không.
- Chưa có feature nghiệp vụ nào được port; mới có UI kit, theme và các file `reserved`.

## 2. Original User Goals

Các yêu cầu dưới đây giữ nguyên ý định gốc, gộp theo cụm.

**A. Tiếp nhận handoff và tài liệu dự án**

- Load handoff cũ, đối chiếu workspace, sẵn sàng nhận task tiếp theo.
- Sửa sơ đồ `use-case-overview`: căn giữa cột actor theo chiều dọc và căn giữa nhãn `Bếp (Kitchen)` so với actor phía trên; thay thế cả `.puml`, `.svg`, `.png`.
- Viết bộ tài liệu database giải thích schema/ERD: từng bảng, từng cột, quan hệ, kiểu dữ liệu, ràng buộc, index, quy tắc nghiệp vụ; được phép chia nhiều file.
- Bổ sung ghi chú rằng schema hiện tại là **baseline sống**, không phải cấu trúc bất biến hay nguồn tham chiếu duy nhất.
- Chuyển task `database-design` từ `active` sang `done`.
- Viết glossary giải thích thuật ngữ chuyên môn (EDD, ETA, ...) để tra cứu.
- Commit thay đổi `.zen` lên nhánh `public`.
- Đánh giá có nên làm roadmap implementation không; chốt MVP và lộ trình.
- Bổ sung tài liệu giải thích vai trò các folder/file ở root workspace.
- Đổi NestJS sang port `8080`.

**B. Hạ tầng và monorepo**

- Chốt version major tech stack trước khi scaffold.
- Tạo task `monorepo-scaffold`, rồi scaffold monorepo.
- Đưa lint/Prettier từ codebase tham chiếu nội bộ vào.
- Áp dụng Prettier cho cả tài liệu `.zen`.
- Commit và push lên `public`; sau đó merge toàn bộ vào `dev`, chuyển sang làm việc trên `dev` và xoá `public` ở local lẫn remote.
- Cài, cấu hình `pnpm` để chạy được project ở local.

**C. Port frontend legacy**

- Dựng lại cấu trúc thư mục tương ứng `seatly-web/src` trong `apps/web/src`, chỉ ở tầng root-source, không tạo file (trừ placeholder nếu cần).
- Rà soát toàn bộ package legacy để xác định package dùng chung; đưa shared contract vào `packages/*`, không nhồi vào `apps/web`.
- Tích hợp bộ shadcn/ui legacy v3 vào monorepo đang dùng v4, xử lý khác biệt version; đồng thời đưa theme Tailwind/shadcn sang.
- Giữ palette gold legacy, đổi foreground của các nền gold sang ink, giữ kích thước control thân thiện touch.
- Không đụng `README.md`, `apps/web/src/middleware.ts`, `apps/web/src/app/page.tsx`.

**D. Môi trường Node**

- Chốt Node `24.19.0` cho dự án.
- Sau đó yêu cầu chuyển **Node hệ thống** sang `24.19.0` bằng nvm, và chỉ cần **commands** để tự chạy trong PowerShell Administrator, không nhờ agent chạy.

## 3. Current State

### Completed

**Tài liệu `.zen`**

- Sơ đồ `use-case-overview.puml/.svg/.png` đã căn giữa cột actor; thêm `skinparam defaultTextAlignment center` và 3 spacer layout-only; đo lệch tâm `-2 px`, khoảng cách actor `366/365/366 px`.
- 11 tài liệu database trong `.zen/knowledge/architecture/database/`: `schema-overview`, 5 file nhóm bảng, `schema-relationships`, `schema-keys-indexes`, `schema-constraints`, `schema-business-rules`, `schema-open-questions`.
- Ghi chú “schema là baseline sống” ở 3 nơi: `schema-overview.md`, `schema-open-questions.md`, `database-design.md`.
- Task `database-design` đã sang `done/`.
- Glossary 2 file: `.zen/knowledge/glossary-seatly.md`, `.zen/knowledge/glossary-engineering.md`.
- Roadmap: `.zen/knowledge/roadmap-implementation.md` (M0–M5, MVP definition, solo strategy).
- `.zen/knowledge/architecture/architecture-workspace-map.md` mô tả vai trò folder/file ở root.
- Prettier quản `.zen/**/*.md` (bỏ `.zen/` khỏi `.prettierignore`, thêm pattern vào script root).
- Task `public-release` đã chuyển sang `tasks/deprecated/`; CI trigger đổi sang `dev`/`staging`/`main`.
- Các commit đã đẩy: `c9a6f59`, `d1aec3f`, `7cde525`, `b140203`, `f3cbaf6`, `51f2a1f`, `eab092c`, `44ac8cf`.

**Hạ tầng**

- Monorepo chạy được: `apps/web` (Next 15.5.29), `apps/api` (Nest 11.2.12), `packages/shared` (Zod 4.6.7).
- API mặc định port `8080`; web `3000`.
- CI chạy install → lint → typecheck → build.
- `pnpm 11.5.0` hoạt động; gỡ global `pnpm@10.10.0` lỗi; `pnpm` trỏ về bản standalone trong thư mục cài đặt user-local (base `10.33.0`).
- Project runtime Node `24.19.0` qua `devEngines.runtime`; `pnpm exec node -v` = `v24.19.0`.

**Frontend UI**

- `apps/web/src` còn 13 thư mục root-source + `components/ui` (ngoại lệ có lý do).
- 9 file `reserved` giữ chỗ, mỗi file một dòng comment.
- Theme legacy đã migrate sang Tailwind 4 trong `apps/web/src/styles/globals.css`.
- 31 file trong `apps/web/src/components/ui` (30 component legacy + `input-group.tsx`), regenerate từ registry v4 style `radix-nova`.
- `form.tsx` và `date-picker.tsx` port tay (`react-day-picker@10`, `date-fns@4`).
- `layout.tsx` có `ThemeProvider` + `<Toaster richColors />`; font variable `--font-geist-sans`.
- `apps/web/src/types/css.d.ts` khai báo `*.css` để hết lỗi side-effect import.
- Typecheck, lint, format:check pass; Tailwind/PostCSS compile pass; `date-fns-tz` smoke test pass.

### In Progress

- Review scaffold và chạy dev server/health check (task `monorepo-scaffold` vẫn `active`).
- Toàn bộ thay đổi UI/theme/pnpm/Node runtime còn trong working tree, chưa commit.

### Not Started / Remaining

- `pnpm build` (production) và `pnpm dev` chưa chạy lần nào sau khi port UI.
- Chưa port feature nghiệp vụ nào (guest menu, manage dishes, auth, order...).
- Chưa có `@hookform/resolvers` (cần khi port form dùng `zodResolver`).
- Chưa materialize Prisma schema, chưa `prisma validate`, chưa migration/seed.
- `business-analysis` vẫn `pending` chờ owner review.
- Chưa chốt shared contract đầu tiên trong `packages/shared`.

## 4. Key Decisions and Rationale

| Decision                                                                                 | Rationale                                                                                                                          | Evidence/Source                                  |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Giữ stack Next `15.5.29`, Nest `11.2.12`, Zod `4.6.7`, Tailwind `4.3.5`, ESLint `9.39.5` | Next 15 vì quen; Nest 11 là bản cao nhất `nestjs-zod@5.6.0` còn peer; ESLint 10 không được `eslint-config-next@15` hỗ trợ          | Task `monorepo-scaffold`, mục Decisions          |
| Regenerate shadcn từ registry v4 thay vì port file v3                                    | Component shadcn là source copy-in; port nguyên trạng sẽ tạo hai hệ UI (`@radix-ui/react-*` + `radix-ui`, `forwardRef` + React 19) | Khảo sát 30 file legacy + `shadcn add --dry-run` |
| Theme gold giữ nguyên, đổi foreground sang ink `#1a1a1a`                                 | Gold `#c1a875` với chữ trắng chỉ `2.30:1` (fail WCAG AA); với ink đạt `7.56:1`                                                     | Đo contrast trong session                        |
| Giữ kích thước touch legacy (button `h-10`, input `h-10`, icon 40px)                     | App nhà hàng dùng tablet/điện thoại; v4 mặc định `h-8` quá nhỏ                                                                     | Patch trực tiếp trong file generated             |
| `components/ui` là ngoại lệ của quy tắc “chỉ root-source dir”                            | `button.tsx` đã được `app/page.tsx` import; xoá sẽ hỏng build                                                                      | Trao đổi 2026-12-10 01:10                        |
| Placeholder tên `reserved`, mỗi file một dòng comment                                    | Người dùng từ chối `stub`, `placeholder`, `sample`; `reserved` trung tính, đúng nghĩa giữ chỗ                                      | Trao đổi 01:31–01:42                             |
| Không tạo `packages/ui`, `packages/zod`, `packages/date-fns`                             | Chỉ có một frontend; `zod`/`date-fns` là dependency, không phải package để share                                                   | Rà soát 58 package legacy                        |
| Dùng `pnpm runtime set node 24.19.0` (project-local)                                     | Không đổi Node toàn máy; `use-node-version` không còn tác dụng ở pnpm 11                                                           | Thử nghiệm 2026-12-10 02:21–02:22                |
| `pnpm@11.5.0` pin bằng `packageManager`                                                  | Đã kiểm chứng; `pnpm@12` là latest nhưng thêm biến số                                                                              | Root `package.json`                              |
| Giữ lịch sử `public` thay vì rewrite/squash                                              | Tránh thao tác phá huỷ lịch sử; rủi ro commit cũ được chấp nhận tạm thời                                                           | Commit `7cde525`                                 |
| `dev` là nhánh làm việc chính, `public` đã xoá                                           | Đơn giản hoá workflow; `public` là ancestor của `dev` trước khi xoá                                                                | Commit `44ac8cf`                                 |
| Không tự commit, không tự tạo tài liệu `.zen`                                            | Người dùng phản hồi agent commit quá thường xuyên và tạo tài liệu không được yêu cầu                                               | Phản hồi 2026-12-09 08:50                        |
| Không nhắc tên codebase tham chiếu nội bộ trong tài liệu ghi chú                         | Yêu cầu trực tiếp; commit `8f0707f` đã bị gỡ bằng `git reset --soft`                                                               | 2026-12-09 08:50–08:53                           |

## 5. Critical Context for Continuation

**Constraints**

- Không commit/push khi chưa được yêu cầu rõ.
- Không đụng `README.md` (root), `apps/web/src/middleware.ts`, `apps/web/src/app/page.tsx` — đây là file người dùng tự sửa.
- Chỉ tạo thư mục root-source dưới `apps/web/src`; không tạo file ngoài `reserved` placeholder.
- Shared contract thật đặt trong `packages/*`, không trong `apps/web`.
- Comment trong code phải tiếng Anh (rule `no-vietnamese-comments` đang bật).
- Root file `.zen` (`README.md`, `AGENTS.md`, `INDEX.md`, `TASKS.md`, `TEMPLATES.md`) viết tiếng Anh; tài liệu nội dung viết tiếng Việt.
- Không đưa session ID, tên codebase tham chiếu, đường dẫn tuyệt đối vào tài liệu sẽ public.

**User preferences / conventions**

- Tiếng Việt có dấu; giữ identifier kỹ thuật bằng tiếng Anh.
- Thích giải thích có ví dụ, bảng so sánh, nói rõ tradeoff; không thích kết luận vội.
- Muốn tự chạy command hệ thống; agent chỉ đưa command.
- Không thích agent tự mở rộng scope, tự tạo tài liệu, tự commit.
- Đặt tên file/thư mục bằng tiếng Anh, kebab-case.

**Assumptions**

- Demo đồ án, solo 100%, không có frontend/QA riêng.
- MVP gồm service request và báo cáo doanh thu mức mỏng.
- Một database PostgreSQL, backend modular monolith (chưa tách microservices).

**Rejected or failed approaches**

- Port nguyên 30 file shadcn v3 + cài `@radix-ui/react-*` + `tailwindcss-animate`.
- `use-node-version=24.19.0` trong `.npmrc` — pnpm 11 bỏ qua.
- Script copy Node 24 vào thư mục nvm hệ thống và đổi symlink — không cần, vì `nvm.exe` chỉ cần elevation.
- Kết luận `nvm.exe` hỏng — sai; binary có `main.elevatedRun`, `elevate.cmd`, `UAC`.
- `init --monorepo` của shadcn — tạo project mới, không phù hợp repo hiện tại.
- Rewrite/squash lịch sử `public` trước khi push.

**Relevant external references**

- Legacy frontend: private archive; xem quy ước `.zen/shared/paths-legacy-archive.md` (không ghi đường dẫn tuyệt đối).
- Codebase tham chiếu NestJS/Zod: private reference (tên và đường dẫn không đưa vào tài liệu public).
- shadcn monorepo docs: `https://ui.shadcn.com/docs/monorepo`
- pnpm runtime: `https://pnpm.io/cli/runtime`

## 6. Files, Artifacts, and Workspace State

### Changed or Created Files

| Path                                                                      | Status                           | Notes                                                                                                                                               |
| ------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/styles/globals.css`                                         | Mới (thay `src/app/globals.css`) | Theme legacy HSL → `hsl(...)`, gold/ink, shadow, `@utility scroll`                                                                                  |
| `apps/web/src/app/globals.css`                                            | Đã xoá                           | Nội dung chuyển sang `src/styles/globals.css`                                                                                                       |
| `apps/web/src/app/layout.tsx`                                             | Sửa                              | `ThemeProvider`, `Toaster`, `--font-geist-sans`                                                                                                     |
| `apps/web/src/app/page.tsx`                                               | Người dùng sửa                   | Hiện chỉ `<div>Home Page</div>`; **không đụng**                                                                                                     |
| `apps/web/src/middleware.ts`                                              | Người dùng tạo                   | File rỗng; **không đụng**                                                                                                                           |
| `apps/web/src/components/ui/*.tsx`                                        | 31 file                          | 29 stock v4 + `form.tsx` + `date-picker.tsx` (+ `input-group.tsx`)                                                                                  |
| `apps/web/src/components/ui/button.tsx`                                   | Sửa                              | Touch size `h-10`/`h-9`/`h-11`, icon 40px                                                                                                           |
| `apps/web/src/providers/theme-provider.tsx`                               | Mới                              | Wrapper `next-themes`                                                                                                                               |
| `apps/web/src/types/css.d.ts`                                             | Mới                              | `declare module '*.css'`                                                                                                                            |
| `apps/web/src/{apis,config,constants,hooks,queries,schemas,store,types}/` | Mới                              | Mỗi thư mục một file `reserved`                                                                                                                     |
| `apps/web/src/providers/reserved-provider.tsx`                            | Đã xoá                           | Đã có `theme-provider.tsx` thật                                                                                                                     |
| `apps/web/components.json`                                                | Sửa                              | `tailwind.css` → `src/styles/globals.css`                                                                                                           |
| `apps/web/package.json`                                                   | Sửa                              | Thêm `cmdk`, `vaul`, `sonner`, `next-themes`, `react-day-picker@10`, `date-fns@4`, `date-fns-tz@3`, `react-hook-form@7`; `shadcn` → devDependencies |
| `package.json`                                                            | Sửa                              | Thêm `devEngines.runtime` Node 24.19.0                                                                                                              |
| `pnpm-lock.yaml`                                                          | Sửa                              | Theo dependency mới                                                                                                                                 |
| `.github/workflows/ci.yml`                                                | Staged                           | Trigger `dev`/`staging`/`main`, bỏ `public`                                                                                                         |
| `.zen/TASKS.md`                                                           | Staged                           | `public-release` deprecated                                                                                                                         |
| `.zen/knowledge/architecture/architecture-workspace-map.md`               | Staged                           | API port 8080                                                                                                                                       |
| `.zen/tasks/deprecated/public-release/public-release.md`                  | Staged (A)                       | Thay bản `pending`                                                                                                                                  |
| `.zen/tasks/pending/public-release/public-release.md`                     | Staged (D)                       | Đã chuyển đi                                                                                                                                        |
| `README.md`                                                               | Untracked                        | 15 byte, người dùng tạo; **không đụng**                                                                                                             |

### Artifacts to Read First

- `.zen/TASKS.md` — trạng thái task hiện tại.
- `.zen/tasks/active/monorepo-scaffold/monorepo-scaffold.md` — version matrix và next action.
- `.zen/knowledge/roadmap-implementation.md` — M0–M5, MVP boundary.
- `.zen/knowledge/architecture/database/schema-open-questions.md` — gap và `OQ-DB` trước khi materialize.
- `.zen/AGENTS.md` — placement, language, task protocol.
- `.zen/archive/handoffs/handoff-20261202-0532-tai-cau-truc-du-an-seatly.md` — bối cảnh nghiệp vụ trước đó.
- `apps/web/src/styles/globals.css` — theme hiện tại.
- `apps/web/components.json` — cấu hình shadcn.

### Git Snapshot

```text
branch: dev
HEAD:   44ac8cf merge: replace dev content with public monorepo scaffold

recent:
44ac8cf merge: replace dev content with public monorepo scaffold
eab092c docs(zen): add sanitized 2026-12-02 handoff
51f2a1f feat: scaffold pnpm turborepo monorepo
f3cbaf6 docs(zen): create monorepo scaffold task
3889f6c docs(zen): evaluate shadcn ui for Seatly
b140203 docs(zen): add monorepo and package manager research notes
7cde525 docs(zen): record temporary public history decision
d1aec3f docs(zen): add implementation roadmap and sanitize public docs

staged (5):
M .github/workflows/ci.yml
M .zen/TASKS.md
M .zen/knowledge/architecture/architecture-workspace-map.md
A .zen/tasks/deprecated/public-release/public-release.md
D .zen/tasks/pending/public-release/public-release.md

unstaged (8):
M apps/web/components.json
M apps/web/package.json
D apps/web/src/app/globals.css
M apps/web/src/app/layout.tsx
M apps/web/src/app/page.tsx
M apps/web/src/components/ui/button.tsx
M package.json
M pnpm-lock.yaml

untracked: README.md, middleware.ts, 31 component files, 8 reserved dirs, styles/, types/, providers/
```

## 7. Compressed Session Content

### 7.1. Tiếp nhận handoff cũ (2026-12-07)

Đọc handoff `handoff-20261202-0532`, đối chiếu workspace. Kết luận: nội dung nghiệp vụ còn hiệu lực; drift chính là đợt tái cấu trúc `.zen` ngày 03-12 chưa commit (3 rename staged, 8 file sửa, `.zen/archive/` untracked). Xác nhận: 28 `D-*`, 103 `BR-*`, 8 `UC-*`; 21 bảng trong DBML nhưng chưa có Prisma; root `README.md`/`LICENSE`/`.gitignore` thiếu; remote có 4 branch cũ, chưa push. Không sửa gì.

### 7.2. Sơ đồ use case (2026-12-08)

Thử layout PlantUML: `defaultTextAlignment center` căn được nhãn; 3 spacer trong suốt neo vào `UC07/UC09/UC08` dồn cột actor vào giữa. Kết quả đo: lệch `-2 px`, khoảng cách actor đều `366/365/366 px`, tâm nhãn `x ≈ 130.6`. Graphviz reflow nhẹ thứ tự use case ở giữa; quan hệ actor–use case không đổi. Ghi đè `.puml`, `.svg`, `.png`.

### 7.3. Bộ tài liệu database (2026-12-08)

Tạo 11 file trong `.zen/knowledge/architecture/database/`. Bao phủ 21/21 bảng, 14/14 enum, 37 quan hệ. Các gap lớn được ghi vào `schema-open-questions.md`, không tự quyết: `users` thiếu `password_hash`; `sessions` thiếu `opened_at`/`opened_by_membership_id`; `order_items` thiếu `created_at`; `audit_logs` thiếu before/after (BR-082 chưa đủ); `payment_qrs` thiếu unique version; nhiều bảng thiếu timestamp; “một Owner một quán” chưa enforce ở DB.

Sau đó bổ sung ghi chú “schema là baseline sống” vào `schema-overview.md` (mục 1.1), `schema-open-questions.md`, `database-design.md`; chuyển task `database-design` sang `done/` ở mức thiết kế (validate/migration/seed vẫn `not run`).

### 7.4. Glossary và commit đầu (2026-12-09)

Tạo `glossary-seatly.md` (nghiệp vụ, cặp dễ nhầm, mã `D/BR/UC/OQ`) và `glossary-engineering.md` (schema, DBML, PlantUML, realtime, Git). Định nghĩa EDD là hạn chót nội bộ của bếp (`order_items.due_at`), ETA là khoảng khách thấy; công thức `due_at = submitted_at + prep_minutes + buffer`.

Commit `c9a6f59` (28 file) lên `public`, cố ý không commit file handoff vì chứa thông tin nội bộ chưa sanitize.

### 7.5. Roadmap implementation

Trao đổi và chốt 3 điểm: demo đồ án, solo 100%, MVP có service request + báo cáo doanh thu mỏng. Tạo `.zen/knowledge/roadmap-implementation.md` với M0–M5; M0 là gate (review `business-analysis`, chốt `OQ-DB`, materialize Prisma, scaffold, seed). Đối chiếu `docs` cũ trên `main`/`dev`/`staging`: dùng khung sprint và danh sách màn hình, bỏ schema 8 bảng và status cũ.

Commit `d1aec3f` (roadmap + sanitize thuật ngữ), sau đó `7cde525` ghi nhận quyết định giữ nguyên lịch sử `public` thay vì rewrite.

### 7.6. Giải thích kiến trúc và chọn package manager

Giải thích monorepo vs pnpm vs Turborepo; monorepo vs microservices (hai trục độc lập, Seatly nên là monorepo + modular monolith). So sánh pnpm/npm/Yarn 4/Bun; kết luận pnpm là default, npm là fallback. Đánh giá shadcn monorepo: không thay thế Turborepo; với MVP đặt shadcn trong `apps/web`, chưa tách `packages/ui`.

Tạo 4 tài liệu research và commit `b140203`.

### 7.7. Chốt version và scaffold

Tạo task `monorepo-scaffold` (`f3cbaf6`). Chốt: Node 24.19.0, pnpm 11.5.0, Next 15.5.29, Nest 11.2.12, `nestjs-zod` 5.6.0, Zod 4.6.7, TS 5.9.3, Tailwind 4.3.5, ESLint 9.39.5, shadcn `radix`.

Phân tích hai codebase tham chiếu, tạo research `analysis-nestjs-zod-reference-2026-12-09.md`, commit `8f0707f`. Người dùng phản hồi: agent commit quá thường xuyên và tự tạo tài liệu không được yêu cầu, đồng thời không muốn nhắc tên codebase tham chiếu. Agent xoá file, gỡ tham chiếu, `git reset --soft HEAD~1` để bỏ `8f0707f`, và đặt quy tắc: không tự commit, không tự tạo tài liệu `.zen`.

Scaffold: root workspace, `apps/web`, `apps/api` (`GET /health`), `packages/shared` (`healthResponseSchema`), lint/Prettier (3 custom rule), CI. Các check `install/build/lint/typecheck/test/e2e` pass; `pnpm dev` chưa chạy.

### 7.8. Prettier, workspace map, port 8080, push

- Bỏ `.zen/` khỏi `.prettierignore`, thêm `.zen/**/*.md` vào script; 36 file được format.
- Tạo `architecture-workspace-map.md`.
- Đổi API sang port `8080` (`main.ts`, `.env.example`, fallback URL trong web, workspace map).
- Commit `51f2a1f` (73 file) và push `origin/public`; đổi remote sang repo `seatly` trên GitHub.
- Sanitize handoff cũ (bỏ session ID và tên các codebase tham chiếu nội bộ) rồi commit `eab092c`.
- Merge `public` vào `dev` bằng `44ac8cf`; `dev` giống hệt `public`; legacy `docs/`, `seatly-server/`, `seatly-web/` bị xoá khỏi tip nhưng còn trong lịch sử.
- Chuyển sang `dev`, xoá `public` local + remote.
- Cập nhật CI trigger sang `dev`/`staging`/`main`; chuyển task `public-release` sang `deprecated`. **Hai thay đổi này vẫn staged, chưa commit.**

### 7.9. Port frontend legacy — cấu trúc và package

Đối chiếu `seatly-web/src` (62 thư mục) với `apps/web/src`: tạo 58 thư mục, giữ 5 file hiện có. Sau đó người dùng yêu cầu chỉ giữ tầng root-source: xoá 48 thư mục con, còn 13 thư mục; `components/ui` là ngoại lệ vì có `button.tsx`.

Rà soát 58 package legacy: chỉ `zod` và `date-fns` là ứng viên shared thật; `zod` đã có trong `@seatly/shared`; 51 package còn lại là frontend/dev-only. Kết luận không copy schema legacy (khác role, status, payment method, mô hình bảng).

Sửa lỗi TS “Cannot find module or type declarations for side-effect import” bằng `apps/web/src/types/css.d.ts`; xác nhận bằng `tsc --noEmit --noUncheckedSideEffectImports`.

Chốt tên placeholder `reserved` sau khi loại `stub`, `placeholder`, `sample`; tạo 9 file, mỗi file một dòng `// Reserved for future implementation.`

### 7.10. Migrate shadcn v3 → v4 và theme

Khảo sát: legacy dùng CLI 3.x style `default`, `@radix-ui/react-*` rời, Tailwind 3, `forwardRef`; monorepo dùng CLI 4.24.1 style `radix-nova`, package `radix-ui` hợp nhất, React 19. Sửa `components.json` trỏ đúng `src/styles/globals.css` để `shadcn` CLI hoạt động.

Chốt 3 điểm: regenerate v4, gold + ink foreground, giữ touch size legacy. Thực hiện:

- Phase 1 theme: HSL triplet → `hsl(...)`, giữ palette ấm, đổi `primary-foreground`/`accent-foreground`/`sidebar-primary-foreground` sang ink, giữ shadow, thêm `@utility scroll`/`hide-scrollbar`, sửa self-reference font.
- Phase 2 generate 29 component stock; `form.tsx` không còn trong registry nên port tay (`Slot.Root`, `data-slot`, không `forwardRef`).
- Phase 3 port `date-picker.tsx` sang `react-day-picker@10`, sửa stale closure của wheel handler và duplicate ID.
- Phase 4 wiring: `ThemeProvider`, `Toaster`, `shadcn` → devDependencies, xoá `reserved-provider.tsx`.

Check: typecheck/lint/format pass, Tailwind compile pass, `date-fns-tz` smoke test pass. `next build` chưa chạy.

### 7.11. Sửa môi trường pnpm và Node

Chẩn đoán: `pnpm` trên PATH là shim Corepack của Node 24 nhưng chạy bằng Node 20 → `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`; bản standalone trong thư mục cài đặt user-local (10.33.0) bị che. Gỡ global `pnpm@10.10.0`, `pnpm` trỏ về bản standalone.

Thử `use-node-version` (không tác dụng ở pnpm 11), `pnpm env use --global` (cài nhưng PATH vẫn ưu tiên Node 20), cuối cùng dùng `pnpm runtime set node 24.19.0` → thêm `devEngines.runtime`, `pnpm exec node -v` = `v24.19.0`. `pnpm install --frozen-lockfile` pass từ shell PowerShell và CMD mới.

### 7.12. Node global và nvm

Người dùng hỏi vì sao `node -v` vẫn 20.19.0. Giải thích Node 24 chỉ là project runtime. Đưa flow nvm đơn giản; sau đó kết luận sai là `nvm.exe` hỏng (exit 0, không output) và đưa script copy dài. Người dùng phản hồi “bình thường chỉ cần `nvm install`/`nvm use`”. Kiểm tra lại binary: có `main.elevatedRun`, `elevate.cmd`, `UAC` → `nvm.exe` cần elevation, không hỏng. Xin lỗi và đưa lại flow đơn giản.

Cuối session giải thích `pnpm -v` ngoài project là `10.33.0` và `pnpm exec node` lỗi `ERR_PNPM_RECURSIVE_EXEC_NO_PACKAGE` vì cả hai đều là cấu hình project-local.

## 8. Blockers, Risks, and Open Questions

**Blockers**

- Chưa có kết quả `nvm version` / `nvm install 24.19.0` / `nvm use 24.19.0` trong PowerShell Administrator. Node hệ thống vẫn `v20.19.0`; nvm root hệ thống chưa có `v24.19.0` (chỉ tới `v22.19.0`).
- `next build` và dev server chưa chạy; chưa xác nhận runtime thật của UI sau migrate.

**Risks**

- Toàn bộ UI/theme/pnpm đang uncommitted; nếu reset nhầm sẽ mất công migrate.
- Staged changes từ 2026-12-09 (CI, TASKS, workspace map, public-release) đã treo gần một ngày, dễ bị commit lẫn với UI.
- `shadcn` patch size nằm trực tiếp trong file generated; lần `shadcn add --diff` sau sẽ thấy diff lớn.
- `cn` dependency (`cn@^0.5.2`) là package lạ, không phải `clsx` + `tailwind-merge`; `lib/utils.ts` đang re-export từ đó.
- `@hookform/resolvers` chưa cài; port form dùng `zodResolver` sẽ fail.
- Handoff trong `.zen/archive/handoffs/` đã được sanitize; vẫn nên kiểm tra lại một lần trước khi commit lên `dev` (public repo).
- `apps/web/src/app/page.tsx` đã bị người dùng đổi thành `<div>Home Page</div>`, nên check `/health` trên web không còn giá trị.

**Open questions**

- Có đổi Node hệ thống sang 24.19.0 bằng nvm không, hay giữ project-local?
- Commit UI/theme thành một commit hay tách theme / components / tooling?
- Chạy `next build` trước hay port feature trước?
- Feature đầu tiên: guest menu hay manage dishes?
- Shared contract đầu tiên trong `@seatly/shared` là gì (menu, session, order)?
- Có cần giữ `README.md` 15 byte hiện tại hay viết lại sau?

## 9. Recommended Next Actions

1. Chốt lại trạng thái git: tách staged cũ (CI + `.zen`) khỏi UI/theme, hoặc commit riêng từng cụm khi người dùng đồng ý.
2. Chạy `pnpm --filter @seatly/web build` (và `pnpm dev` nếu được đồng ý) để xác nhận production build sau migrate UI.
3. Chạy flow nvm trong PowerShell Administrator và báo kết quả; nếu `nvm version` vẫn im lặng, dùng script dự phòng đã đưa trong session.
4. Cập nhật task `monorepo-scaffold`: ghi nhận UI/theme migration, đổi next action sang review UI + build; đóng task khi build pass.
5. Chọn feature đầu tiên (guest menu hoặc manage dishes), viết contract Zod 4 trong `packages/shared`, rồi port UI.
6. Cài `@hookform/resolvers` khi bắt đầu port form.
7. Trước khi commit handoff: kiểm tra lại lần cuối; bản này đã được sanitize session ID và đường dẫn tuyệt đối.

## 10. Continuation Instructions

```text
You are continuing work from a portable handoff document. First read this entire handoff, then inspect the referenced files/artifacts before making changes. Preserve the listed constraints and decisions. Start with next action #1 unless the repository state has changed; if it has changed, explain the difference before proceeding.
```

## 11. Recommended Skills / Tools for the Next Session

- `surface-craft` — nếu cần sửa layout/state/responsive của UI vừa port.
- `impeccable` — nếu cần đánh giá hoặc tinh chỉnh thiết kế.
- `code-review` — trước khi commit cụm UI/theme lớn.
- `database-schema-standards` — khi materialize Prisma từ 21 bảng.
- `prosewright` — khi viết tài liệu `.zen` dài.
- `diagram-intelligence` — nếu thêm/sửa sơ đồ Mermaid trong tài liệu.

## 12. Verification Commands for the User to Run

```bash
# Trong project
pnpm -v
pnpm exec node -v
pnpm install --frozen-lockfile
pnpm --filter @seatly/web typecheck
pnpm --filter @seatly/web lint
pnpm format:check

# Build và dev (chưa chạy trong session)
pnpm --filter @seatly/web build
pnpm dev
```

```powershell
# PowerShell Administrator — chưa có kết quả xác nhận
nvm version
nvm install 24.19.0
nvm use 24.19.0
node -v
npm -v
```

## 13. Data Sources and Provenance

- **Sources used:** OpenCode session history, git state (`branch`, `log`, `status`, `diff --stat`), file thật trong repo (`package.json`, `apps/web/package.json`, `apps/web/components.json`, `layout.tsx`, `page.tsx`, `TASKS.md`, task entry).
- **Sources unavailable/skipped:** báo cáo schema rev2 đầy đủ từ một session thiết kế database trước đó (nội dung assistant rỗng trong local session store); kết quả `nvm` trong Administrator; kết quả `next build`; kết quả CI trên GitHub.
- **Redacted content:** không có secret. Session ID, đường dẫn tuyệt đối và tên codebase tham chiếu nội bộ đã được bỏ khỏi bản này.
- **Confidence:** trạng thái git và file là quan sát trực tiếp; các con số contrast, kích thước, số bảng lấy từ báo cáo trong session, không đo lại trong lần tạo handoff này.
