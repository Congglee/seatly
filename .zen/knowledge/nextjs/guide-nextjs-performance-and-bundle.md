---
title: Hiệu năng và tối ưu bundle JavaScript trong Next.js
type: knowledge
status: active
updated: 2026-12-26
---

# Hiệu năng và tối ưu bundle JavaScript trong Next.js

> TL;DR: Mọi module bắt đầu bằng `"use client"` (và dependency nó import) đều gửi JS xuống trình duyệt; giữ ranh giới client nhỏ và tách util server/client là cách giảm bundle mạnh nhất. Dùng `@next/bundle-analyzer` xem đúng tab Client (kích thước gzip), tìm thư viện server-only lọt vào client (`jsonwebtoken`, `crypto`, thư viện nặng như chart) rồi tách hoặc lazy-load. Đo bằng `next build` + `next start` production, Lighthouse/Network ẩn danh, đừng chỉ nhìn `dev`. Ảnh/font/skeleton/streaming bổ sung cho hiệu năng cảm nhận.

## 1. Ranh giới client quyết định bundle

- Server Component không gửi render logic xuống client; `"use client"` kéo theo toàn bộ module import trong file đó (và chuỗi import của chúng) vào bundle trình duyệt.
- Đưa `page.tsx`/layout giữ Server Component, chỉ tách thành Client Component lá thật sự cần hook/event/browser API; truyền dữ liệu serializable qua props thay vì để client tự fetch lại.
- Provider toàn cục (`QueryProvider`, `ThemeProvider`, `AuthProvider`) là client boundary; giữ chương trình trong provider nhỏ, không import component nặng/thư viện server vào file provider hoặc layout.
- Tránh import từ barrel file lớn kéo theo side effect; kiểm tra bằng analyzer thay vì suy đoán theo tên package.

## 2. Tách util client/server và tránh server-only lọt bundle

- Không để chung một file `utils.ts`/`lib.ts` chứa cả hàm dùng browser (format ngày, class name) và hàm server (verify JWT, đọc secret, gọi DB/fs). Khi Client Component import một export từ file đó, bundler có thể kéo cả module và dependency server vào bundle client.
- Tách rõ `lib/client/*` và `lib/server/*`; đặt `import 'server-only'` ở đầu module chỉ chạy server để build fail ngay nếu bị import từ Client Component (Next.js hỗ trợ sẵn).
- Ví dụ kinh điển: `jsonwebtoken` kéo `crypto-browserify` ~98 KB vào client; `jwt-decode` nhẹ hơn nhiều và chỉ để decode (không verify chữ ký) — quyền thực vẫn kiểm tra ở server. Trong một ví dụ học tập, tách util giảm First Load JS từ khoảng 233 KB xuống 87 KB; số liệu minh họa cho hiệu quả, không phải mục tiêu cho mọi dự án.
- Không đưa token logic/secret vào Client Component dù chỉ để “tiện” đọc `exp`; mọi thứ cần bảo mật nằm sau server/BFF.

## 3. Đo bundle bằng `@next/bundle-analyzer`

```ts
// next.config.ts
import createNextIntlPlugin from 'next-intl/plugin'
import NextBundleAnalyzer from '@next/bundle-analyzer'
import type { NextConfig } from 'next'

const withNextIntl = createNextIntlPlugin()
const withBundleAnalyzer = NextBundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })

const nextConfig: NextConfig = {}

export default withBundleAnalyzer(withNextIntl(nextConfig))
```

- Đặt `withBundleAnalyzer` ở **lớp ngoài cùng** để đo cả JS do plugin khác (`next-intl`) chèn vào.
- Chạy `ANALYZE=true pnpm build` (PowerShell: `$env:ANALYZE="true"; pnpm build`). Mở các tab: **Node.js** (server) và **Edge** không ảnh hưởng bundle browser; tab **Client** mới quan trọng. Tìm module lạ/tăng đột biến trong các chunk client, đọc kích thước gzip thay vì parsed size.
- First Load JS hiển thị trên build có thể làm tròn hoặc không đổi dù chunk đã nhỏ đi; xác nhận bằng tab Network của bản production (`next build` + `next start`), lọc JS và xem transferred/compressed.
- Analyzer không có trong dependency Seatly hiện tại; chỉ thêm khi cần điều tra hoặc tối ưu theo kế hoạch, không tự thêm dependency vào repo.

## 4. Lazy load và chia tách khi cần

- Thành phần nặng ít hiển thị (chart dashboard, editor, dialog QR/lịch nâng cao) có thể `next/dynamic(() => import('./Heavy'), { loading: () => <Skeleton />, ssr: false })`; `ssr: false` chỉ dùng được trong Client Component (Next.js 15). Cân nhắc trade-off tránh nhấp nháy/SEO nếu phần đó cần render server.
- Với dialog/drawer phức tạp, tách code component mở dialog theo nhu cầu; với thư viện biểu đồ, chỉ import component cần thiết và hạn chế truyền data lớn không cần thiết.
- Không lazy-load component above-the-fold cần cho LCP/SEO (hero, tiêu đề, nội dung chính) nếu không có lý do.

## 5. Ảnh, font và hiệu năng cảm nhận

- Ảnh: đúng kích thước hiển thị, `sizes` cho responsive, `quality` vừa phải, ảnh first-view `priority`, ảnh dưới màn hình lazy; `next/font` self-host giảm request bên thứ ba và layout shift. Xem [style, asset và UI](./guide-nextjs-styling-assets-and-ui.md).
- Loading/Suspense: `loading.tsx` cho vùng route, `<Suspense fallback>` cho phần chậm, skeleton cho `isPending` lần đầu; tránh spinner toàn trang cho thao tác nhỏ. Nút submit có spinner + disable để cảm giác phản hồi nhanh và tránh double submit.
- Server Component + streaming cho phép trả HTML sớm; không đọc cookie/session ở root layout nếu chỉ vùng nhỏ cần, tránh biến toàn site thành dynamic và mất cache HTML.
- Giữ HTML server-rendered có nội dung cho SEO và first paint; xem [rendering và caching](./concept-nextjs-rendering-and-caching.md).

## 6. Lighthouse và quy trình đo

- Luôn đo trên bản production (`pnpm --filter @seatly/web build` rồi `start`), cửa sổ ẩn danh, ưu tiên thiết bị di động; đo cả trước/sau để so sánh, tránh chạy dev server (HMR, unminified, source maps).
- Lighthouse chấm theo lab conditions; xem từng audit (LCP, CLS, INP/TBT, ảnh quá lớn, JS không dùng, font) để biết nguyên nhân thay vì chỉ nhìn điểm số. Dùng Network/Performance panel kiểm tra thực tế dữ liệu mạng của người dùng.
- Với app có realtime/socket: giữ payload event gọn, tránh refetch toàn bộ bảng/list khi chỉ một item đổi; reuse query cache; tránh gọi API trùng do cả mutation và socket cùng invalidate.

## 7. Quy trình kiểm tra của Seatly (Observed)

- Repo dùng pnpm + Turborepo; các lệnh kiểm tra liên quan web: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (hoặc lọc `pnpm --filter @seatly/web ...`). CI hiện chạy install, lint, typecheck, test, build; e2e chưa nằm trong CI (theo bản đồ workspace).
- `apps/web` chưa cấu hình `@next/bundle-analyzer`; `next.config.ts` có `transpilePackages: ['@seatly/shared']` và `images.remotePatterns`. Dashboard dùng thư viện chart client (`recharts` trong dependency) và các trang quản trị có nhiều Client Component; khi bundle tăng, ưu tiên kiểm tra chart, component UI nặng và providers trước khi thêm tối ưu phức tạp.
- Một số component upload (UploadThing), socket client, QR nằm ở client boundary; giữ helper server (auth, upload API key) tách khỏi các module này.

## 8. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
- [Style, asset và UI](./guide-nextjs-styling-assets-and-ui.md)
- [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md)
- [Deploy Vercel](./guide-nextjs-deployment-vercel.md)
