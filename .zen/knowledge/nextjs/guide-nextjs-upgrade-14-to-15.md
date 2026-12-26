---
title: Nâng cấp Next.js 14 lên Next.js 15 và tương thích React 19
type: knowledge
status: active
updated: 2026-12-26
---

# Nâng cấp Next.js 14 lên Next.js 15 và tương thích React 19

> TL;DR: Next.js 15 đổi hai hành vi lớn: request APIs (`params`, `searchParams`, `cookies()`, `headers()`, `draftMode()`) chuyển sang async/Promise và cache mặc định bị đảo (fetch/GET route handler không còn cache). Quy trình an toàn: làm sạch working tree, chạy codemod trên nhánh riêng, review thủ công cả type lẫn `await` (codemod hay sửa thiếu một vế), xử lý peer dependency React 19 bằng version tương thích chứ không lạm dụng `--force`, sửa các API thư viện đổi (`next-intl`, Radix title…), rồi kiểm chứng bằng `next build` + `next start` và các luồng tay. Seatly hiện đã ở Next.js 15.5.29/React 19.3.1; tài liệu này dùng khi nâng tiếp, làm lại môi trường hoặc tham chiếu thay đổi từ 14.

## 1. Chuẩn bị và phạm vi

- Đọc trước bảng thay đổi 14 → 15 và 15 → 16 tại [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md); tài liệu đó là nguồn tổng hợp mốc phiên bản, doc này là checklist thực hành rút từ quá trình nâng cấp thực tế.
- Working tree phải sạch (commit hoặc stash) vì codemod sửa hàng loạt file; nên làm trên nhánh riêng để diff dễ đọc và rollback.
- Kiểm tra Node.js đạt yêu cầu Next.js 15 (tối thiểu 18.18; Seatly yêu cầu Node 24.19), đã `install` dependencies để codemod đọc được version hiện tại. Lockfile và version trong `package.json` phải là nguồn sự thật.
- Rà các thư viện chính (UI, form, i18n, chart, auth) xem đã hỗ trợ React 19 chưa; ghi lại điểm nghẽn peer dependency trước khi nâng.

## 2. Chạy codemod và review `package.json`

```bash
npx @next/codemod@canary upgrade latest
# Nếu đã nâng version thủ công, chạy riêng codemod next-async-request-api của @next/codemod.
```

- Codemod hỏi từng bước (Turbopack cho dev, React 19, type React 19…). Ngày nay chọn React 19 **stable** và type `@types/react`/`@types/react-dom` cùng major, không giữ bản RC/alias `npm:types-react@rc` như giai đoạn thử nghiệm 2024 trừ khi cố ý.
- Review `package.json` theo nhóm thay đổi: `next`, `react`/`react-dom`, type packages, `eslint`/`eslint-config-next`, script `dev` (Turbopack `--turbopack` tùy chọn). Không để codemod thêm alias/overrides lạ mà không hiểu lý do.
- `next.config.mjs` có thể đổi sang `next.config.ts` với type `NextConfig` (Next.js 15 hỗ trợ đọc trực tiếp, không cần cài `ts-node`).
- Turbopack cho `next dev` là tùy chọn; `next build` ở Next.js 15 vẫn mặc định webpack (Turbopack build beta ở 15.5, mặc định ở 16). Nếu dự án có custom webpack, kiểm tra ảnh hưởng trước khi bật Turbopack build.

## 3. Async request APIs — sai sót thường gặp

Từ Next.js 15, trong Server Component/Route Handler:

| API                                     | Next.js 14       | Next.js 15                          |
| --------------------------------------- | ---------------- | ----------------------------------- |
| `params` của page/layout/route          | `{ id: string }` | `Promise<{ id: string }>` → `await` |
| `searchParams` của page                 | `{ q?: string }` | `Promise<...>` → `await`            |
| `cookies()`, `headers()`, `draftMode()` | gọi đồng bộ      | trả Promise → `await`               |
| `generateMetadata` props                | params đồng bộ   | `params`/`searchParams` là Promise  |

```tsx
// Next.js 14
export default function Page({ params }: { params: { id: string } }) {
  return <div>{params.id}</div>
}

// Next.js 15
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <div>{id}</div>
}
```

- Codemod có thể chỉ sửa một vế: khai báo type `Promise` nhưng quên `await`, hoặc thêm `await` nhưng type vẫn là object. Review thủ công từng page/layout/route handler/`generateMetadata` có `params`/`searchParams`/`cookies()`.
- Nếu khai báo type `Promise` nhưng không đọc giá trị, không cần `await`; chỉ không được dùng nó như object đồng bộ. Ở Next.js 16, truy cập đồng bộ bị bỏ hẳn nên đừng để nợ kỹ thuật.
- `cookies()` trong Route Handler phải `await cookies()`; nhớ cả `headers()` và `draftMode()` dù ít dùng.
- Client Component dùng `use()` với Promise được truyền từ Server nếu cần; không `useEffect` chỉ để await params.

## 4. Cache mặc định thay đổi

- Next.js 14: `fetch` mặc định `force-cache`; GET Route Handler được cache mặc định. Next.js 15: `fetch` mặc định `no-store`; GET Route Handler không cache trừ khi `dynamic = 'force-static'`/cấu hình tương ứng; Client Router Cache không giữ page segment mặc định như trước (layout/loading vẫn cache).
- Rà toàn bộ `fetch`/HTTP wrapper:
  - Trang public muốn static: thêm `cache: 'force-cache'` hoặc `next: { revalidate, tags }` rõ ràng; nếu dùng `@tanstack/react-query` server prefetch cũng cần cấu hình tương ứng.
  - Trang/dữ liệu theo user: giữ `no-store` (mặc định) nhưng bỏ các `no-store` thừa nếu không cần; kiểm tra route nào vô tình từ static thành dynamic hoặc ngược lại.
- Chạy `next build` xem ký hiệu `○`/`ƒ` từng route; so sánh với trước nâng cấp để phát hiện thay đổi ngoài ý muốn. Xem [rendering và caching](./concept-nextjs-rendering-and-caching.md).

## 5. Dependency, React 19 và lỗi runtime

- Không dùng `--force`/`--legacy-peer-deps` như giải pháp lâu dài: nó bỏ qua kiểm tra version chứ không làm thư viện tương thích. Nâng thư viện lên bản hỗ trợ React 19 hoặc thay thế; nếu tạm thời phải dùng, ghi lại lý do và theo dõi gỡ bỏ.
- Có thể dùng `npm-check-updates` (`ncu` xem, `ncu -u` chỉ sửa `package.json`, chưa cài) để rà package lạc hậu; đọc kỹ major/minor, package `0.x` có thể breaking ngay minor, không tin tuyệt đối màu sắc công cụ. Với Seatly dùng pnpm, sau khi sửa version chạy cài đặt qua pnpm và kiểm tra lockfile.
- Khi kẹt dependency: tạo dự án mới cùng version Next.js bằng `create-next-app` để so `package.json`, xóa `node_modules`/lockfile/overrides thử lại, hoặc tìm bản thư viện tương thích.
- Lỗi hay gặp sau nâng:
  - **Radix/shadcn Dialog/Sheet thiếu Title/Description**: báo lỗi runtime khi mở (không lỗi build). Thêm `DialogHeader`/`SheetHeader` có `DialogTitle`/`SheetTitle` (và Description), ẩn bằng `sr-only` thay vì `hidden`. Kiểm tra cả menu mobile dùng Sheet.
  - **Type thư viện đổi** (ví dụ `next-themes` không export type trong một số bản): thử build với type hiện có trước; chỉ bỏ type/dùng `any` khi thật sự bị lỗi và ghi chú lý do, ưu tiên nâng version thư viện.
  - **Hydration/Strict Mode**: double effect lộ lỗi cleanup (interval, refresh, socket); sửa cleanup/idempotency, không tắt Strict Mode.
  - **Sai `Select`/controlled component**: các lỗi này thường lộ sau nâng cấp hoặc khi refactor form; kiểm tra `value` thay cho `defaultValue`.

## 6. `next-intl` từ bản cũ lên 3.24+

Nếu dự án có i18n, nâng cấp thường kéo theo thay đổi API:

- Bố cục cũ `src/i18n.ts` + `src/i18n/navigation.ts` → `src/i18n/routing.ts` (`defineRouting` + `createNavigation`) và `src/i18n/request.ts` (`getRequestConfig(async ({ requestLocale }) => ...)`).
- `unstable_setRequestLocale` → `setRequestLocale`; import navigation từ `@/i18n/navigation` → `@/i18n/routing`.
- `redirect` của next-intl nhận object `{ href, locale }`, không nhận string trơn; `usePathname` trả path không có locale; đổi ngôn ngữ `router.replace(pathname, { locale })` rồi `router.refresh()`.
- `next.config.ts`: `createNextIntlPlugin()` và đặt `withBundleAnalyzer` ngoài cùng.
- Kiểm tra lỗi `params` type `Promise`, `ThemeProviderProps`, `html-to-text` limit; build + `next start` thay vì chỉ dev. Bản 3.24+ sửa lỗi prefetch production của parallel/intercepting routes; xem chi tiết [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md).

## 7. Kiểm chứng sau nâng cấp

1. `pnpm install` sạch và lockfile diff hợp lý.
2. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (nếu có) và `pnpm --filter @seatly/web build`; xử lý cảnh báo mới, không chỉ lỗi.
3. Chạy `next start` (hoặc `pnpm --filter @seatly/web start`) và smoke test:
   - Đăng nhập/đăng xuất/refresh token hết hạn; điều hướng khi thiếu cookie; role khác nhau vào đúng trang chủ.
   - Điều hướng client, F5/deep link, modal/intercepting nếu có, đổi ngôn ngữ nếu có.
   - Form tạo/sửa/xóa, upload ảnh preview, phân trang/filter, socket realtime disconnect/reconnect.
   - Xem cả console trình duyệt và log server; lỗi Radix/hydration chỉ lộ khi mở component.
4. Nếu gặp lỗi dữ liệu cũ sau build: xóa `.next/cache` (hoặc `.next`) rồi build lại để loại trừ build cache trước khi sửa logic.
5. Ghi lại các package còn nợ nâng cấp và follow-up thay vì che bằng `any`/`--force`.

## 8. Liên quan

- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
- [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md)
- [Parallel/intercepting routes](./pattern-nextjs-parallel-intercepting-routes.md)
- [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md)
