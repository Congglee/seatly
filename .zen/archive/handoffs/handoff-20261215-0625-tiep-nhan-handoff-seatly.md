---
title: Seatly UI port, logo, cleanup, and release handoff
type: archive
status: archived
updated: 2026-12-15
---

# Handoff: Tiếp nhận handoff Seatly

> **Archive note:** Snapshot của session `Tiếp nhận handoff Seatly`, tạo 2026-12-15 06:25. Nội dung đã được sanitize: không có session ID, đường dẫn tuyệt đối, tên codebase tham chiếu nội bộ hay credential. Trạng thái hiện tại do git, `TASKS.md` và task entry quyết định; tài liệu này không phải nguồn sự thật.

**Created at:** 2026-12-15 06:25 (local)
**Source environment:** OpenCode
**Content language:** Vietnamese
**Continuation context:** Fresh session / agent khác
**Project root:** workspace root của repo `seatly` (absolute path không ghi trong tài liệu public)
**Branch:** `dev` @ `7d6dfca` (session làm việc và commit tới `0bd1f35`)
**Session title:** `Tiếp nhận handoff Seatly`
**Status:** Completed — UI shell, logo mark, cleanup, build và push đã xong; không còn task đang chạy.

## 1. Executive Summary

- Session bắt đầu ngày 2026-12-10 05:48 bằng `/resume-handoff` với handoff `handoff-20261210-0313-tiep-nhan-handoff-du-an-seatly.md`, rồi kéo dài qua 5 ngày với nhiều đợt yêu cầu liên tiếp.
- Công việc chính gồm: bổ sung Working agreements vào `.zen/AGENTS.md`; port UI/UX legacy sang `apps/web` dạng clickable UI shell dùng mock data; xóa 8 file `reserved`; đổi 55 export mock sang prefix `Mock`; viết `.zen/knowledge/runtime-nextjs-15-16.md`; rà soát và sửa nhiều lệch UI so với legacy; thay ảnh local bằng URL ngoài; thiết kế logo mới; đánh giá skill `logo-design` và `shadcn`; dọn `"use client"` từ 58 xuống 14; chạy `next build` pass; sanitize handoff cũ rồi commit và push lên `dev`.
- Commit của session là `0bd1f35` (`feat: port legacy UI and finalize project shell`), 220 file, `+15317/-312`, đã push `44ac8cf..0bd1f35 dev -> dev`.
- Sau commit của session, workspace ghi nhận thêm `7d6dfca` (`feat: add shadcn UI design-system skill`) thêm `.agents/skills/shadcn/`; session này không tạo commit đó. `dev` và `origin/dev` hiện cùng ở `7d6dfca`.
- Tại thời điểm tạo handoff: working tree sạch, không có dev server nào listen ở các cổng 3000/3001/4000, `.agents/skills/` chỉ còn `shadcn/`.
- Mọi yêu cầu trong session đã hoàn tất; không còn blocker. Handoff này là file untracked duy nhất sau khi được tạo.

## 2. Original User Goals

- **Tiếp nhận handoff và làm việc có kỷ luật:** sẵn sàng nhận việc tiếp theo; không tự commit/push; không tự tạo tài liệu `.zen`; nếu thấy tài liệu hữu ích thì đề xuất mục đích và vị trí rồi chờ duyệt; không nhắc tên codebase tham chiếu nội bộ; thêm quy tắc vào `.zen/AGENTS.md`.
- **Port UI/UX legacy sang `apps/web`:** chỉ lấy giao diện, không API/auth/socket/persistence/business logic; dạng clickable UI shell dùng local state và mock data; phủ auth, guest và manage; `/` tạm redirect sang `/login`, không port landing; mirror đầy đủ cây thư mục `src`; giữ cấu trúc, pattern, layout, spacing, copy tiếng Việt của legacy trên stack hiện tại (Next 15.5.29, React 19.3.1, Tailwind v4, 31 component shadcn v4, palette vàng ấm, Geist); format/lint theo monorepo hiện tại.
- **Dọn placeholder:** xóa mọi file `reserved` trong `apps/web/src`; thêm `.gitkeep` cho thư mục rỗng, không thêm cho thư mục còn file khác.
- **Đồng bộ tên mock:** prefix/suffix `Mock` cho toàn bộ type, schema, enum dùng mock data trong `apps/web/src/schemas` và `apps/web/src/constants/type.ts`.
- **Tài liệu Next.js:** biên soạn ghi chú Next.js 15 so với 14, cập nhật bối cảnh Next.js 16, lưu vào `.zen/knowledge`; sau đó bỏ mọi provenance nội bộ khỏi tài liệu.
- **Rà soát parity UI/UX với legacy:** sửa design system, light theme, mobile; xử lý shadow vàng, chiều rộng drawer/dialog/sheet, cursor hover, animation overlay; ẩn submenu báo cáo, giữ Đăng ký dạng toast; xóa ảnh local khỏi repo và thay bằng ảnh/QR từ nguồn ngoài.
- **Thiết kế logo:** đánh giá skill `logo-design`; thay `ConciergeBell` + gradient bằng logo chuyên nghiệp dùng cho favicon, app icon và biển QR; vì dự án chỉ demo/portfolio nên làm nhanh, giữ tên Seatly.
- **Đánh giá skill `shadcn`:** kiểm tra tương thích với stack hiện tại, thử guardrail và registry.
- **Dọn `"use client"`:** chỉ giữ primitives ở boundary cần thiết, không lặp lại ở component con trong `_components`.
- **Release:** sanitize handoff 2026-12-10 trước khi commit public; commit/push toàn bộ thay đổi dự án lên `dev`, không commit `.agents/` theo lựa chọn của người dùng; build production cần được đồng ý trước.

## 3. Current State

### Completed

- **Quy ước `.zen`:** thêm mục `8.1 Working agreements` vào `.zen/AGENTS.md` (không tự commit, không tự tạo tài liệu, không thêm root file/zone, không ghi session ID/absolute path/tên codebase nội bộ, coi handoff là historical context).
- **UI port:** mirror cây thư mục legacy; tạo route cho auth/login, `/tables/[number]`, guest menu/orders, manage dashboard/orders/dishes/tables/accounts/settings; `/manage/orders/pending` và `cooking` redirect về `/manage/orders`; `/` redirect `/login`; không tạo `app/(public)/page.tsx`.
- **Dependencies UI-only:** thêm `@tanstack/react-table@^8.21.3`, `recharts@^2.15.0`, `qrcode`, `@types/qrcode`, `clsx`, `tailwind-merge`; bỏ package `cn`; `components/ui` dùng `@/lib/utils`.
- **Mock data và schemas:** mock data tập trung ở `apps/web/src/constants/mock-data.ts`; đổi 55 export (37 type trong 8 file schema + 18 export ở `constants/type.ts`) sang prefix `Mock`, cập nhật 54 file import/usage; giữ nguyên tên file.
- **Dọn `reserved`:** xóa 8 file `reserved`; thêm `.gitkeep` ở `apps/web/src/apis`, `config`, `queries`; các thư mục khác đã có file hoặc `.gitkeep`.
- **Tài liệu Next.js:** tạo `.zen/knowledge/runtime-nextjs-15-16.md` (201 dòng sau khi sanitize), đối chiếu Next 15/15.1–15.5/16; ghi rõ Seatly ghim Next 15.5.29, React 19.3.1.
- **Parity UI:** canh lại 16 nhóm shadcn primitives theo style legacy; thêm breakpoint `xs: 480px`; sửa foreground tokens; sửa sidebar toggle/submenu; login card, Google icon, nút Đăng ký; avatar state ở Settings; cố định timestamp mock để hết hydration mismatch; sửa `AuthLayout` bỏ class `container` của Tailwind 4; hoàn tất pass light theme và mobile 390×844.
- **Bốn lỗi parity do người dùng chỉ ra:** khôi phục thang shadow mặc định Tailwind v3 (hết quầng vàng); sửa `SheetContent` để width từ trang ghi đè đúng (672px/512px thay vì 384px, mobile 390px, menu 292.8px); thêm `cursor: pointer` cho `button` và `[role="button"]`; đưa animation về legacy (Sheet mở 500ms/đóng 300ms, Dialog/AlertDialog 200ms có slide, Dropdown/Select bỏ duration-100); Drawer cao 231.6px khớp legacy.
- **Ảnh/QR:** xóa `public/banner.png`, `public/images/logo.png`, `dish-placeholder.png`, `qr-placeholder.png` (bớt khoảng 7.3 MB asset thừa); tạo `apps/web/src/constants/mock-images.ts` với 12 ảnh món từ Unsplash/Pexels, ảnh fallback và QR từ `api.qrserver.com`; thêm `remotePatterns` trong `apps/web/next.config.ts`; runtime đã kiểm tra ảnh/QR tải được.
- **Logo:** chọn hướng A — S trong ô; tích hợp `apps/web/src/components/logo.tsx` (SVG inline tile vàng `#C1A875`, chữ S mực `#1F1D1A`, wordmark Geist theo `text-foreground`, giữ nguyên props cũ) và `apps/web/src/app/icon.svg` (audit 99/100); bỏ Lucide `ConciergeBell` và gradient.
- **Shadcn guardrails:** thêm 4 bullet vào `.zen/AGENTS.md` về CLI read-only/diff, rewrite import `cn`, preset chỉ là metadata, không thêm `@shadcn` vào `components.json`; giữ `"registries": {}`; `components.json` trỏ `tailwind.css` về `src/styles/globals.css`.
- **`"use client"`:** giảm từ 58 xuống 14 file trong `apps/web/src/app`; thêm `"use client"` cho `settings-view.tsx`; bỏ directive ở 45 component con theo import graph; giữ boundary ở route manage/guest/auth, layout/filter/nav và entry form.
- **Kiểm tra:** `pnpm --filter @seatly/web typecheck` pass; `lint` pass (còn 1 warning có sẵn ở `apps/web/src/middleware.ts:3:28`, `request` không dùng); Prettier pass; `pnpm --filter @seatly/web build` pass, compile 6.4s, sinh 16/16 static pages, exit code 0.
- **Release:** sanitize `.zen/archive/handoffs/handoff-20261210-0313-tiep-nhan-handoff-du-an-seatly.md`; commit `0bd1f35` (220 file) và push lên `origin/dev`; `.agents/` không được stage/commit theo lựa chọn của người dùng.
- **Sau session:** commit `7d6dfca` thêm `.agents/skills/shadcn/` (21 file, `+3733`), `dev` = `origin/dev`; `git status` sạch trước khi tạo handoff này.

### In Progress

- Không còn task nào đang làm dở.

### Not Started / Remaining

- Không có trang cho `/manage/reports/*` (submenu đã comment ẩn trong `menu-items.ts`); `/register` chỉ hiện toast, không có trang.
- Chưa nối backend thật, auth/session, API, WebSocket, persistence; toàn bộ UI vẫn là mock/UI-only.
- Chưa làm kit nhận diện đầy đủ cho logo (path cứng cho chữ S, favicon raster, app icon 192/512, maskable, biển QR in một màu, guideline) vì người dùng chọn làm gọn cho demo.
- Chưa xử lý pháp lý/trademark cho tên Seatly; chưa chạy test 8 người hay audit sau khi chốt logo.
- Chưa có quyết định commit handoff này hay không.

## 4. Key Decisions and Rationale

| Quyết định                                                                     | Lý do / bằng chứng                                                                                                                             |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Clickable UI shell, UI-only, mock data                                         | Người dùng chốt trong `/ask-me`; giữ tương tác cục bộ mà không thêm backend/auth/socket.                                                       |
| Dùng kit shadcn v4 hiện tại, adapt page/component legacy                       | Tránh hai hệ UI; giữ stack Next 15.5.29, React 19, Tailwind v4; không port v3.                                                                 |
| Giữ layout/pattern legacy, format/lint theo monorepo hiện tại                  | Người dùng yêu cầu giữ tối đa style/structure legacy nhưng thống nhất Prettier/ESLint của monorepo.                                            |
| `/` redirect sang `/login`, không port landing                                 | Người dùng sẽ redesign landing sau; `app/(public)/page.tsx` cố ý không tồn tại.                                                                |
| Mirror full nested tree, thư mục rỗng dùng `.gitkeep`                          | Giữ cấu trúc legacy; sau đó xóa toàn bộ file `reserved` theo yêu cầu mới.                                                                      |
| Đổi export mock sang prefix `Mock`, giữ tên file `*.schema.ts`                 | Đồng bộ với `mock-data.ts`, tránh nhầm mock với contract thật; khi nối backend có thể tách lại.                                                |
| Ẩn submenu báo cáo bằng comment, giữ Đăng ký dạng toast                        | Legacy không có page tương ứng; người dùng chọn ẩn tạm và giữ toast.                                                                           |
| Xóa ảnh local, dùng URL Unsplash/Pexels và `api.qrserver.com`                  | Giảm asset trùng lặp ~7.3 MB; chấp nhận hotlink cho demo/portfolio.                                                                            |
| Logo A — S trong ô; giữ tên Seatly                                             | Người dùng chốt demo/portfolio, ưu tiên nhanh gọn; bỏ qua pháp lý và test 8 người dù có cảnh báo trùng tên.                                    |
| Shadcn CLI chỉ dùng read-only/diff; không thêm `@shadcn` vào `components.json` | CLI 4.24.1 overwrite component legacy, đổi import sang `cn`, preset dùng `jetbrains-mono`; `@shadcn` là namespace built-in làm config invalid. |
| Dọn `"use client"` theo import graph, thêm boundary cho `settings-view.tsx`    | `settings-view` là server component import các section client; 45 file con inherit boundary từ view.                                           |
| Build production cần được đồng ý                                               | Quy ước của người dùng; đã được đồng ý và chạy pass trước khi commit.                                                                          |
| Sanitize handoff trước khi commit; không commit `.agents/`                     | Tránh lộ session ID/đường dẫn/tên nội bộ và tránh commit thư viện logo 9,98 MB; người dùng chọn giữ `.agents/` ngoài commit.                   |

## 5. Critical Context for Continuation

- **Quyền hạn:** không tự commit, push, amend, rebase, rewrite history; không tự tạo task/tài liệu `.zen`; nếu thấy tài liệu hữu ích thì đề xuất trước. Build production, dev server, install hoặc thay đổi cấu hình lớn cần hỏi trước.
- **Tài liệu public phải sạch:** không ghi session ID, đường dẫn tuyệt đối, tên codebase tham chiếu nội bộ, credential hay machine-specific identifiers vào `.zen`/repo public. Handoff đã được sanitize theo quy tắc này.
- **Stack:** Next `15.5.29`, React `19.3.1`, Tailwind `4.3.5`, shadcn CLI `4.24.1`, `pnpm@11.5.0`, Node project runtime `24.19.0`; dùng `pnpm --filter @seatly/web ...`.
- **UI:** giữ parity legacy, palette vàng ấm (`#C1A875`), Geist; `apps/web/src/components/ui` là bản customized legacy, không phải upstream. Không chạy `shadcn add/apply/init --preset/--overwrite` khi chưa được duyệt.
- **File user-owned:** `README.md` do người dùng tạo, đã commit trong `0bd1f35`; `apps/web/src/middleware.ts` không được sửa trong session, còn warning lint. Không đụng `TASKS.md`/task state nếu người dùng không yêu cầu.
- **Giả định/giới hạn:** đồng hồ mock cố định ở 2026-12-13 nên dialog QR có thể hiện “Đã hết hạn”; ảnh hotlink từ Unsplash/Pexels và QR từ `api.qrserver.com` chỉ phù hợp demo; `Mock*` schemas là contract tạm thời.
- **Cách tiếp cận bị loại/đã thất bại:**
  - Port shadcn v3 hoặc static replica/mock-backend prototype: người dùng chọn clickable UI shell + kit v4.
  - Port landing và tạo `app/(public)/page.tsx`: đã bỏ để tránh trùng route.
  - Thêm `@shadcn` vào `registries`: gây lỗi cấu hình, đã revert về `{}`.
  - Chạy shadcn CLI `add`/`apply`/`init --preset`: bị bác vì overwrite component legacy và lệch font Geist.
  - Logo design full process, audit/test pháp lý: dừng lại vì mục tiêu demo/portfolio và người dùng muốn nhanh.
  - Script xóa `"use client"` lần đầu cắt nhầm ký tự `i` của `import` ở 45 file; đã phát hiện và sửa toàn bộ trước khi kiểm tra.
  - Wrapper heavy-command cho `next build` lỗi `spawn pnpm ENOENT` rồi `spawn EINVAL`; lệnh `pnpm --filter @seatly/web build` chạy trực tiếp sau đó pass.
  - Dev server legacy/current từng chạy ở 3000/3001 (legacy API 4000) để đối chiếu; hiện đã tắt (không thấy listener khi kiểm tra lúc tạo handoff).
- **Tên Seatly:** có xung đột công khai với Seatly Software Ltd (UK trademark UK00004407888, classes 35/42/43), seatlypos.com (Hong Kong, POS + QR ordering), seatly.pl, myseatly.com. Đây chỉ là ghi nhận cho tương lai; demo/portfolio đã được chốt giữ tên và bỏ qua bước pháp lý. Nếu chuyển sang thương mại, phải xem lại.

## 6. Files, Artifacts, and Workspace State

### Changed or Created Files

| Path                                                                                                        | Trạng thái               | Ghi chú                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.zen/AGENTS.md`                                                                                            | Modified                 | Working agreements 8.1 và 4 guardrail shadcn                                                                                                                                                |
| `.zen/knowledge/runtime-nextjs-15-16.md`                                                                    | Created                  | Tài liệu Next.js 15/16, 201 dòng, đã bỏ provenance nội bộ                                                                                                                                   |
| `.zen/archive/handoffs/handoff-20261210-0313-tiep-nhan-handoff-du-an-seatly.md`                             | Created/Modified         | Handoff cũ đã sanitize và commit                                                                                                                                                            |
| `.zen/archive/handoffs/handoff-20261215-0625-tiep-nhan-handoff-seatly.md`                                   | Created                  | Handoff này, untracked                                                                                                                                                                      |
| `apps/web/src/app/page.tsx`                                                                                 | Modified                 | Redirect `/` sang `/login`                                                                                                                                                                  |
| `apps/web/src/app/(public)/**`                                                                              | Created                  | Auth layout/login/switcher, `/tables/[number]` entry                                                                                                                                        |
| `apps/web/src/app/guest/**`                                                                                 | Created                  | Guest menu/orders, `_components`, view boundaries                                                                                                                                           |
| `apps/web/src/app/manage/**`                                                                                | Created                  | Layout, sidebar/menu, dashboard, orders, dishes, tables, accounts, settings; pending/cooking redirect                                                                                       |
| `apps/web/src/app/manage/settings/settings-view.tsx`                                                        | Modified                 | Thêm `"use client"` boundary                                                                                                                                                                |
| `apps/web/src/app/icon.svg`                                                                                 | Created                  | Favicon/app icon Seatly                                                                                                                                                                     |
| `apps/web/src/components/logo.tsx`                                                                          | Modified                 | Logo tile vàng + S mực + wordmark Geist                                                                                                                                                     |
| `apps/web/src/components/**`                                                                                | Created/Modified         | Shared components: DataTable, AutoPagination, Combobox, Loader, ModeToggle, Notifications, ResponsiveModal, QRCodeTable, SubmitButton, TableStatusBadge, AccountAvatarUpload, UserNav, v.v. |
| `apps/web/src/components/ui/**`                                                                             | Modified                 | 16 nhóm primitives chỉnh theo legacy; cursor/shadow/animation/width fixes                                                                                                                   |
| `apps/web/src/constants/mock-data.ts`                                                                       | Modified                 | Mock data tập trung, timestamp cố định                                                                                                                                                      |
| `apps/web/src/constants/mock-images.ts`                                                                     | Created                  | 12 ảnh món Unsplash/Pexels, fallback, URL QR                                                                                                                                                |
| `apps/web/src/constants/menu-items.ts`                                                                      | Modified                 | Comment ẩn submenu Báo cáo & thống kê, bỏ import `BarChart3`                                                                                                                                |
| `apps/web/src/constants/type.ts`, `apps/web/src/schemas/*.schema.ts`                                        | Modified                 | 55 export đổi sang prefix `Mock`                                                                                                                                                            |
| `apps/web/src/styles/globals.css`                                                                           | Modified                 | Token Tailwind v4, breakpoint `xs`, cursor pointer, shadow/animation legacy                                                                                                                 |
| `apps/web/next.config.ts`                                                                                   | Modified                 | `remotePatterns` cho Unsplash, Pexels, `api.qrserver.com`                                                                                                                                   |
| `apps/web/components.json`                                                                                  | Modified                 | `tailwind.css` → `src/styles/globals.css`; `registries: {}`                                                                                                                                 |
| `apps/web/package.json`, `pnpm-lock.yaml`, root `package.json`                                              | Modified                 | UI-only deps, bỏ `cn`                                                                                                                                                                       |
| `apps/web/src/apis`, `config`, `queries` `.gitkeep`                                                         | Created                  | Giữ thư mục rỗng sau khi xóa file `reserved`                                                                                                                                                |
| 8 file `reserved` dưới `apps/web/src`                                                                       | Deleted                  | `reserved.api.ts`, `reserved-config.ts`, `reserved-constants.ts`, `use-reserved-hook.ts`, `use-reserved-query.ts`, `reserved.schema.ts`, `use-reserved-store.ts`, `reserved.type.ts`        |
| `apps/web/public/banner.png`, `images/logo.png`, `images/dish-placeholder.png`, `images/qr-placeholder.png` | Deleted                  | Thay bằng URL ngoài; `apps/web/public` rỗng                                                                                                                                                 |
| `apps/web/src/app/globals.css`                                                                              | Deleted                  | Đã chuyển sang `src/styles/globals.css`                                                                                                                                                     |
| `.agents/skills/shadcn/**`                                                                                  | Added (commit `7d6dfca`) | 21 file, không phải thao tác của session này; hiện được track                                                                                                                               |

Các file khác trong commit `0bd1f35` có thể xem bằng `git show --stat 0bd1f35`.

### Artifacts to Read First

- `.zen/AGENTS.md` — đọc mục 8.1 trước khi làm bất cứ gì trong repo.
- `.zen/INDEX.md`, `.zen/TASKS.md`, `.zen/knowledge/roadmap-implementation.md` — zone map, task state và lộ trình M0–M5.
- `.zen/archive/handoffs/handoff-20261210-0313-tiep-nhan-handoff-du-an-seatly.md` — snapshot lịch sử trước session này.
- `apps/web/src/styles/globals.css` — token, breakpoint và animation legacy.
- `apps/web/src/components/logo.tsx`, `apps/web/src/app/icon.svg` — nhận diện Seatly hiện tại.
- `apps/web/src/constants/mock-data.ts`, `apps/web/src/constants/mock-images.ts`, `apps/web/src/constants/menu-items.ts` — mock data, ảnh/QR và menu đã ẩn báo cáo.
- `.zen/knowledge/runtime-nextjs-15-16.md` — bối cảnh Next 15/16; dự án chưa nâng cấp lên 16.

### Git Snapshot

```text
branch: dev
HEAD: 7d6dfca feat: add shadcn UI design-system skill
origin/dev: 7d6dfca (dev và origin/dev đồng bộ, kiểm tra 2026-12-15 06:25)
session commit: 0bd1f35 feat: port legacy UI and finalize project shell
parent: 44ac8cf merge: replace dev content with public monorepo scaffold
session commit stats: 220 files changed, 15317 insertions(+), 312 deletions(-)
push: 44ac8cf..0bd1f35 dev -> dev (GitHub báo bypass rule "Changes must be made through a pull request")
working tree: sạch trước khi tạo handoff này
handoff này: ??.zen/archive/handoffs/handoff-20261215-0625-tiep-nhan-handoff-seatly.md (chưa commit)
```

Lưu ý: `7d6dfca` xuất hiện sau thời điểm session commit, chỉ thêm `.agents/skills/shadcn/`; session không tạo commit này và không xóa `logo-design`, nhưng tại lúc kiểm tra `.agents/skills/` chỉ còn `shadcn/`.

## 7. Compressed Session Content

**2026-12-10 — Resume handoff.** Session đọc handoff `handoff-20261210-0313...` và đối chiếu workspace: `dev` @ `44ac8cf` không đổi, index đã reset (0 staged), Node hệ thống đã lên `24.19.0`, dev từng compile `/` nhưng chưa có `BUILD_ID`, `middleware.ts` đang thiếu so với handoff. Session không sửa gì. Người dùng hỏi có nên thêm file rules vào `.zen`; session tư vấn không tạo `RULES.md`/zone mới mà thêm mục ngắn vào `.zen/AGENTS.md`. Người dùng đồng ý kèm yêu cầu agent vẫn phải đề xuất tài liệu hữu ích; session thêm `8.1 Working agreements`, Prettier pass, `zen doctor` 0 lỗi và 5 warning trong handoff cũ (local-only path).

**Ask-me và chốt brief port UI.** Người dùng yêu cầu trích xuất toàn bộ UI/UX từ private legacy archive sang `apps/web`, chỉ giao diện, không logic. Qua các vòng hỏi, chốt: clickable UI shell cho tất cả nhóm màn hình; dùng 31 component shadcn v4 hiện tại; giữ layout/UX legacy với theme vàng ấm hiện tại; thay `page.tsx` được phép; thêm UI-only dependencies khi cần; dùng mock data kết hợp placeholder. Người dùng bổ sung: mirror đầy đủ cây thư mục nested, `/` trống và redirect `/login`, landing sẽ redesign sau; giữ styles/conventions/patterns của legacy; format/lint theo monorepo hiện tại; layout/pattern legacy + token v4. Brief được xác nhận rồi mới triển khai.

**Triển khai UI shell.** Dựng nền chung (deps UI-only, cây thư mục, constants/schema/mock/utils/global components, root redirect, auth/login, table entry, guest menu/orders), sau đó tách 3 nhánh manage chạy song song: Dashboard + Settings, Dishes + Tables, Accounts + Orders; một subagent từng chạy lệnh git và được nhắc dừng, sau đó không còn thao tác git nào từ subagent. Sửa lỗi type của `recharts`, `DataTable`; cuối cùng typecheck/lint/Prettier pass (chỉ còn warning ở `middleware.ts` do người dùng tạo trong lúc làm). Người dùng yêu cầu xóa 8 file `reserved`; session xóa và thêm `.gitkeep` cho `apis`, `config`, `queries`. Tiếp theo người dùng yêu cầu đổi tên 55 export mock sang prefix `Mock`; session dùng script đổi 514 lượt identifier ở 54 file, giữ tên file và giá trị runtime.

**Tài liệu Next.js.** Người dùng đưa ghi chú cũ và yêu cầu biên soạn lại thành tài liệu trong `.zen`. Session đối chiếu blog/docs Next.js, tạo `.zen/knowledge/runtime-nextjs-15-16.md` 213 dòng, gồm đính chính mốc RC, thay đổi async request APIs/cache, diễn biến 15.1–15.5, bối cảnh 16, bảng breaking changes và checklist nâng cấp. Người dùng chỉ ra session để lọt provenance nội bộ (tên file/khóa học/ngày cũ) vào tài liệu; session xin lỗi, bỏ toàn bộ mục đính chính và câu nguồn gốc, còn 201 dòng, Prettier pass.

**Đối chiếu parity UI.** Session khởi chạy legacy web ở `3000`, legacy API ở `4000`, current web ở `3001`; copy env từ thư mục local-only vào archive (không commit). Người dùng đăng nhập và tạo guest test trên legacy để xem flow. Session sửa hàng loạt lệch hệ thống: Card/Input/Button/Badge/Checkbox/Table/Tabs/Select/DropdownMenu/Popover/Command/Dialog/Sheet/Drawer/AlertDialog/Pagination; thêm breakpoint `xs: 480px`; sidebar; login card + Google icon; avatar Settings; hydration mismatch bằng timestamp cố định; pagination/filter. Sau đó người dùng hỏi về `/manage/reports/*`, `/register`, light/mobile: session comment ẩn submenu báo cáo (bỏ import `BarChart3`), giữ toast Đăng ký, làm pass light theme + mobile 390×844; phát hiện `container` Tailwind 4 làm lệch login nên thay bằng `mx-auto w-full max-w-[1400px] px-8 py-6`. Người dùng sau đó phát hiện đã kiểm tra nhầm cổng (3000 là legacy, 3001 là current) và nêu 4 lỗi; session điều tra nguyên nhân và sửa: bỏ override `--shadow-*` trong `@theme`, sửa width `SheetContent` để trang ghi đè được, thêm `cursor: pointer`, khôi phục animation 500/300ms cho Sheet và 200ms slide cho Dialog/AlertDialog, chỉnh Drawer. Người dùng yêu cầu xóa ảnh local thêm vào trước đó; session xóa 4 PNG, tạo `mock-images.ts`, thay 12 ảnh món + fallback + QR ngoài, thêm `remotePatterns`, kiểm tra runtime ảnh/QR tải đúng.

**Logo.** Người dùng muốn đánh giá skill `logo-design` cho nhu cầu thiết kế lại logo Seatly (hiện dùng `ConciergeBell` + gradient). Session chạy thử pipeline (svg_audit, render_png, concept_sheet, preview_sheet, export_variants, presentation_board), kiểm tra library 1.432 logo chủ yếu tech, kết luận skill phù hợp 7,5/10 nhưng thiếu ngành F&B, thiếu bước tích hợp Next.js/React, board tiếng Anh. Người dùng trả lời 5 câu hỏi (chủ yếu để session tự chọn theo `.zen`; giữ palette vàng ấm; logo dùng cho favicon, app icon, biển QR tại bàn). Session viết brief, rồi người dùng yêu cầu Codex thẩm định; Codex cho 4/10 và đề xuất các cải thiện positioning, thứ bậc thương hiệu, tránh thiên vị concept A, chuẩn hóa Geist, tiêu chí test. Session viết brief v1.1, người dùng duyệt làm bước 1; session audit đối thủ và chuẩn hóa A/B/C bằng Geist, phát hiện tên “Seatly” đã được dùng bởi Seatly UK (có trademark), seatlypos.com (POS + QR Hong Kong) và các sản phẩm khác, nên dừng trước khi làm kit. Người dùng nói dự án chỉ demo/portfolio và muốn làm nhanh gọn; session chốt giữ tên Seatly, chọn hướng A — S trong ô, bỏ test 8 người/pháp lý, tích hợp logo mới vào `logo.tsx` và `icon.svg` (SVG audit 99/100). Người dùng hỏi vì sao lâu; session thừa nhận đã làm quá kỹ so với nhu cầu demo.

**Shadcn skill.** Người dùng hỏi skill `@.agents/skills/shadcn` có tương thích với shadcn/Tailwind v4/Next 15 không. Session chạy `shadcn info --json`, `docs`, `preset resolve`, `add button --dry-run`/`--diff`, `add field --dry-run`, `search @shadcn`; kết luận tương thích version nhưng không an toàn cho project vì `components.json` khai báo `radix-nova` trong khi UI là legacy customized, CLI `add button --diff` sẽ overwrite `button.tsx` và đổi import thành `from "cn"`, preset `b2Oe` dùng `jetbrains-mono` lệch Geist, `search @shadcn` lỗi/libuv assertion trên Windows. Người dùng đồng ý thử thêm guardrail + registry; session thêm 4 bullet vào `.zen/AGENTS.md`, thử thêm `@shadcn` vào `registries` thì `shadcn info --json` báo Invalid configuration nên revert về `{}`; `prettier --check components.json` pass.

**Dọn `"use client"` và build.** Người dùng chỉ ra việc lặp `"use client"` ở component con. Session phân tích import graph, thêm boundary cho `settings-view.tsx`, bỏ directive ở 45 file (accounts 6, dashboard 2, dishes 7, orders 14, tables 6, settings 3, guest 3, manage layout 4), còn 14 file. Một script lỗi cắt nhầm chữ `i` của `import` ở 45 file đã được phát hiện và sửa trước khi chạy kiểm tra. Typecheck/lint/Prettier pass; người dùng đồng ý chạy build; build pass 16/16 static pages, exit 0; chỉ còn warning ở `middleware.ts`.

**Sanitize và release.** Người dùng yêu cầu sanitize handoff 2026-12-10 rồi commit/push toàn bộ thay đổi lên `dev`. Session bỏ session ID, đường dẫn tuyệt đối, tên codebase tham chiếu nội bộ, remote URL cụ thể; cập nhật archive note/risk/next action; xác nhận không còn chuỗi nhạy cảm và Prettier pass. Trước khi stage, session hỏi cách xử lý thư viện logo 9,98 MB trong `.agents`; người dùng chọn “Không commit `.agents/`”. Session stage toàn bộ, loại `.agents/`, tạo commit `0bd1f35` (220 file) và push `origin/dev` thành công; GitHub báo bypass rule PR cho `dev`. Cuối session `git status` chỉ còn `?? .agents/`. Sau đó workspace có thêm commit `7d6dfca` thêm `.agents/skills/shadcn/`; hiện `.agents/skills/logo-design` không còn.

## 8. Blockers, Risks, and Open Questions

- **Không có blocker hiện tại.** Session đã hoàn tất mọi yêu cầu; handoff này chỉ là bước lưu trữ.
- **Lint warning:** `apps/web/src/middleware.ts:3:28` (`request` không dùng) là file user-owned, không sửa trong session; `lint` vẫn pass vì chỉ warning.
- **UI-only gaps:** `/manage/reports/*` không có trang và đang bị ẩn khỏi menu; `/register` chỉ toast. Cần quyết định nếu muốn bổ sung UI hoặc để nguyên.
- **Dữ liệu/asset demo:** ảnh món hotlink từ Unsplash/Pexels, QR từ `api.qrserver.com`; không phù hợp production nếu chưa có license/self-host hoặc CDN. Timestamp mock cố định 2026-12-13 làm dialog QR có thể hiện “Đã hết hạn”.
- **Schemas:** `Mock*` types đang phục vụ mock; khi nối backend nên tách contract thật hoặc đổi tên lại. `@hookform/resolvers` chưa cài; form dùng react-hook-form không resolver.
- **Logo:** bản demo dùng stroke cho chữ S, chưa convert path/print; chưa có bộ favicon raster/app icon 192/512/maskable/biển QR in một màu/guideline. Tên Seatly có xung đột nhãn hiệu và đối thủ cùng ngành; chỉ chấp nhận cho demo/portfolio, nếu thương mại phải xem lại tên, pháp lý và test người dùng.
- **Repo governance:** push vào `dev` đã bypass rule yêu cầu PR. Nếu repo muốn quy trình PR, kiểm tra branch protection trên GitHub trước khi làm tiếp.
- **Trạng thái `.agents/`:** lúc commit người dùng chọn không commit `.agents/`; sau đó `7d6dfca` chỉ thêm `.agents/skills/shadcn/`. `logo-design` không còn trong `.agents/skills/` tại thời điểm kiểm tra; nếu cần dùng lại skill này phải cài lại.
- **Open question:** có muốn commit handoff này không; có muốn bật lại submenu báo cáo/tạo trang register không; có cần chuyển sang giai đoạn backend/M0 không.

## 9. Recommended Next Actions

1. Không cần làm gì thêm cho session này; chỉ hành động khi người dùng yêu cầu. Không tự commit handoff mới.
2. Nếu tiếp tục phát triển sản phẩm: đọc `.zen/knowledge/roadmap-implementation.md`, review `business-analysis`, xử lý các `OQ-DB`, materialize Prisma/seed, đưa shared contract vào `packages/shared`; tách `Mock*` schema khi bắt đầu nối API thật.
3. Nếu tiếp tục UI: quyết định `/manage/reports/*` và `/register`; thay ảnh/QR bằng asset self-host khi lên production; thêm `@hookform/resolvers` nếu form cần validation schema.
4. Nếu logo thành thương mại: tra cứu nhãn hiệu Việt Nam, xem lại tên Seatly, làm full kit (path, favicon/app icon, biển QR in một màu, mockup, guideline) và chạy validation 8 người.
5. Nếu làm việc với shadcn: tuân thủ guardrails ở `.zen/AGENTS.md`; chỉ dùng `info`, `docs`, `view`, `add --dry-run`, `add --diff`; không tự `add`/`apply`/`init --preset`; không thêm `@shadcn` vào `components.json`.
6. Nếu repo cần PR workflow: kiểm tra branch protection của `dev` và cân nhắc có commit handoff này riêng hay không.

## 10. Continuation Instructions

Paste this paragraph into the continuation context:

```text
You are continuing work from a portable handoff document. First read this entire handoff, then inspect the referenced files/artifacts before making changes. Preserve the listed constraints and decisions. Start with next action #1 unless the repository state has changed; if it has changed, explain the difference before proceeding.
```

## 11. Recommended Skills / Tools for the Next Session

- `.zen/AGENTS.md` / `zen-curator` — đọc contract trước khi tạo hay sửa tài liệu `.zen`.
- `opencode-memory` — tra cứu lịch sử session khi cần; chỉ đọc local DB.
- `change-safety-dialogue` — dùng trước khi đụng backend, auth, persistence hoặc thay đổi nhiều flow.
- `prosewright` — dùng khi viết/sửa tài liệu dài hoặc nội dung public.
- `impeccable` / `surface-craft` — dùng nếu cần rà soát tiếp UI parity, responsive, accessibility.
- `shadcn` — chỉ dùng read-only/diff theo guardrails; không tự apply preset.
- `logo-design` — chỉ cần nếu quay lại làm full kit thương mại (hiện không còn trong `.agents/skills/`).
- Browser tool (`openchamber_web` hoặc browser MCP) — dùng để đối chiếu UI trực quan; heavy-command helper cho build/dev server dài.

## 12. Verification Commands for the User to Run

```bash
pnpm --filter @seatly/web typecheck
pnpm --filter @seatly/web lint
pnpm exec prettier --check "apps/web/src/**/*.{ts,tsx,css}"
# Cần sự đồng ý trước khi chạy build (lần chạy trong session đã pass 16/16 trang):
pnpm --filter @seatly/web build
git status --short
git log --oneline -3
```

Ghi chú: các lệnh trên đã pass trong session trước khi tạo handoff này (trừ `build` cần đồng ý lại nếu muốn chạy lại); handoff generation không chạy lại test/build và không khởi động dev server.

## 13. Data Sources and Provenance

- **Sources used:** OpenCode local memory của session `Tiếp nhận handoff Seatly` (session ID đã redacted), gồm user messages, assistant replies, tool results, compaction summaries và `session_part`; trạng thái git hiện tại (branch, HEAD, `origin/dev`, status, log, show `0bd1f35`/`7d6dfca`); file thật trong workspace kiểm tra lúc tạo handoff; output kiểm tra trong session (`typecheck`, `lint`, `prettier`, `next build`, runtime ảnh/QR, shadcn CLI, svg audit).
- **Sources unavailable/skipped:** build/test/dev server không được chạy lại trong lúc tạo handoff (chỉ đọc); không đọc raw reasoning nội bộ của model; không truy vấn lại các session khác; không xem lại toàn bộ nội dung từng file do subagent tạo, chỉ dùng kết quả tổng hợp và kiểm tra hiện tại.
- **Redacted content:** session ID (của session này và subagent), đường dẫn tuyệt đối/máy cá nhân, tên codebase tham chiếu nội bộ, đường dẫn legacy archive, remote URL có username, credential test của legacy và mọi thông tin môi trường cục bộ. Không có secret trong repo.
- **Confidence:** trạng thái git/workspace là quan sát trực tiếp ngày 2026-12-15; chi tiết lịch sử lấy từ session đã lưu, có thể thiếu vài chi tiết tool trung gian nhưng đã đối chiếu với kết quả cuối và file hiện tại.
