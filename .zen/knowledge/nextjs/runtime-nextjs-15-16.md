---
title: Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-20
---

# Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16

> TL;DR: Next.js 15 (stable 21/10/2024) đổi hai thứ làm code Next.js 14 phải sửa: request APIs chuyển sang async và cache mặc định không còn. Các bản 15.1–15.5 bổ sung `after()` stable, Turbopack build beta, Node.js middleware và typed routes. Next.js 16 (stable 21/10/2025) hoàn tất quá trình này bằng Cache Components, Turbopack mặc định và `proxy.ts`. Các mốc dưới đây lấy theo blog và tài liệu chính thức.

## 1. Phạm vi

Tài liệu ghi lại khác biệt giữa Next.js 15 và 14, đối chiếu với trạng thái hiện tại khi Next.js đã có 16. Nội dung được cập nhật theo blog và tài liệu chính thức đến ngày 13/12/2026; đối chiếu repo Seatly ngày 20/12/2026 vẫn ghim `next@15.5.29` và `react@19.3.1`.

Phạm vi: App Router; không hướng dẫn migration từng bước; không đi sâu Pages Router. Phiên bản tham chiếu: 15.0 stable 21/10/2024, 15.5 18/8/2025, 16.5.1 10/12/2026.

## 2. Các mốc chính

Các mốc phát hành dùng trong tài liệu:

| Ngày                  | Mốc               | Nội dung chính                                                                                                          |
| --------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 23/5/2024             | Next.js 15 RC1    | React 19 RC; cache mặc định mới; PPR incremental; `unstable_after`.                                                     |
| 15/10/2024            | Next.js 15 RC2    | Chốt các thay đổi trước bản stable.                                                                                     |
| 21/10/2024            | Next.js 15.0      | Async request APIs; bỏ cache mặc định; Turbopack dev stable; `next.config.ts`; `<Form>`.                                |
| 10/12/2024            | Next.js 15.1      | React 19 stable; `after()` stable; `forbidden`/`unauthorized` experimental.                                             |
| 26/2/2025 – 14/7/2025 | Next.js 15.2–15.4 | Error UI mới; streaming metadata; Node.js middleware experimental; Turbopack build alpha rồi đạt 100% integration test. |
| 18/8/2025             | Next.js 15.5      | Turbopack build beta; Node.js middleware stable; typed routes stable; `next typegen`; `next lint` deprecated.           |
| 21/10/2025            | Next.js 16.0      | Cache Components; Turbopack mặc định; React Compiler stable; `proxy.ts`; React 19.2.                                    |
| 10/12/2026            | Next.js 16.5.1    | Bản vá mới nhất dòng 16.5 tại thời điểm ghi.                                                                            |

## 3. Hai thay đổi cốt lõi

### 3.1. Request APIs chuyển sang async

Next.js 15 chuyển `cookies()`, `headers()`, `draftMode()`, `params` và `searchParams` sang async. `params` và `searchParams` giờ là `Promise`: Server Component dùng `await`, Client Component dùng `use()`.

```tsx
const cookieStore = await cookies()
const { slug } = await params
```

Trong 15, truy cập đồng bộ vẫn chạy nhưng in warning. Next.js 16 xóa hẳn đường đồng bộ, nên code còn `cookies()` không `await` sẽ lỗi. Chạy codemod `next-async-request-api` khi nâng cấp.

Lý do: server cần biết component nào phụ thuộc request để render trước phần còn lại. Đây là nền cho PPR và Cache Components.

### 3.2. Cache mặc định đổi chiều

So sánh mặc định cache ở 14 và 15:

| Loại                     | Next.js 14              | Next.js 15                                                               |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------ |
| `fetch` không có `cache` | `force-cache`           | `no-store`                                                               |
| `GET` Route Handler      | Cache mặc định          | Không cache; opt-in `dynamic = 'force-static'`                           |
| Client Router Cache      | Page segment được cache | `staleTime` 0; layout và `loading` vẫn cache; back/forward vẫn khôi phục |
| Static rendering         | Prerender khi có thể    | Vẫn prerender; "không cache" không có nghĩa là mọi route thành dynamic   |

```ts
const data = await fetch(url) // 15: không cache
const cached = await fetch(url, { cache: 'force-cache' }) // 15: cache
```

`force-dynamic` trong 15 đặt `no-store` cho fetch cache. Khi nâng 14 → 15, bỏ `cache: 'no-store'` dư thừa; thêm `force-cache`, `dynamic = 'force-static'` hoặc `fetchCache = 'default-cache'` ở chỗ cần dữ liệu tĩnh.

Next.js 16 đi xa hơn: Cache Components và `use cache` biến cache thành lựa chọn tường minh ở cấp function/component. `revalidateTag` yêu cầu thêm `cacheLife` profile; `updateTag` và `refresh` xử lý read-your-writes trong Server Actions.

## 4. React 19 và React Compiler

Next.js 15.0 dùng React 19 RC cho App Router; Pages Router có thể giữ React 18. Từ 15.1, React 19 stable dùng được ở cả hai router.

React 19 thêm `useActionState`; `useFormState` vẫn còn nhưng deprecated. `useFormStatus` thêm `data`, `method`, `action`; `ref` truyền như prop; `use()` đọc Promise hoặc Context; có `useOptimistic` và Actions.

React Compiler: 15 experimental qua `babel-plugin-react-compiler` và `experimental.reactCompiler`, build chậm hơn. 16 stable với `reactCompiler: true`, vẫn không bật mặc định và vẫn dùng Babel.

Thư viện bên thứ ba có thể chưa hỗ trợ React 19 ở 15.0; đến 15.1 và 15.5 đã tốt hơn nhiều. Kiểm tra thư viện thực tế của dự án trước khi nâng cấp.

## 5. Turbopack

Trạng thái Turbopack qua từng mốc:

| Mốc       | Trạng thái                                                                |
| --------- | ------------------------------------------------------------------------- |
| 15.0      | `next dev --turbo` stable; dùng cho dev.                                  |
| 15.3–15.4 | `next build --turbopack` alpha, rồi đạt 100% integration test.            |
| 15.5      | Build Turbopack beta.                                                     |
| 16.0      | Mặc định cho cả `next dev` và `next build`; bỏ `--turbopack` khỏi script. |
| 16.5      | Build nhanh hơn, cache file system và dọn cache tự động.                  |

Từ 15.3, cấu hình Turbopack chuyển từ `experimental.turbo` sang `turbopack` ở top-level. Next.js 16 bỏ `experimental.turbopack`.

Nếu dự án có custom webpack, `next build` trên 16 sẽ fail cho đến khi chuyển sang Turbopack hoặc thêm `--webpack`. Trong 15.x, chỉ nên bật Turbopack build ở staging hoặc preview; 16 mới là mặc định production.

## 6. `after()`

`after` chạy sau khi response hoặc prerender xong. Nó không phải Request-time API và không làm route thành dynamic; với static page, callback chạy lúc build hoặc revalidate. API này best-effort: không retry, dừng khi hết `maxDuration` hoặc server dừng. Dùng cho log, analytics, webhook phụ; không dùng cho thanh toán hoặc email quan trọng.

- 15.0: `unstable_after` experimental, cần `experimental.after: true`.
- 15.1: `after` stable, import từ `next/server`, không cần flag.
- 16: vẫn giữ `after` và dùng được trong `proxy.ts`.

Trong Server Component, không gọi `cookies()`/`headers()` bên trong callback; đọc trước rồi truyền giá trị vào. Trong Route Handler và Server Action thì gọi được.

## 7. PPR chuyển thành Cache Components

Next.js 14 giới thiệu PPR: trả khung tĩnh ngay, phần động stream sau qua `Suspense`. Next.js 15 RC thêm cách bật theo từng route bằng `experimental.ppr: 'incremental'` và `experimental_ppr`; 15.0 vẫn để experimental. `use cache` xuất hiện từ 15.0 cũng experimental; 15.4 và 15.5 chuẩn bị cho Cache Components.

Next.js 16 gom PPR, `use cache` và `dynamicIO` vào `cacheComponents`; bỏ `experimental.ppr`, `experimental_ppr`, `experimental.dynamicIO` và `experimental.useCache`; `use cache`, `cacheLife`, `cacheTag` thành stable.

```ts
// Next.js 16
const nextConfig = { cacheComponents: true, partialPrefetching: true }
```

Tài liệu 16.5 yêu cầu đặt `partialPrefetching` tường minh; để trống sẽ có warning. Với 16.0, chỉ `cacheComponents: true` là đủ để bắt đầu.

PPR của 15 canary không tương thích trực tiếp với Cache Components của 16. Nếu đang dùng PPR, giữ nguyên bản 15 canary hiện tại cho đến khi đọc và làm theo hướng dẫn migrate. Đừng chỉ đổi tên flag rồi build.

## 8. Các thay đổi khác trong 15

Các thay đổi còn lại của dòng 15:

| Nhóm                  | Thay đổi                                                                                                                    | Phiên bản  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Debug                 | Hydration error chi tiết; source map gọn hơn; error overlay mới; streaming metadata.                                        | 15.0–15.2  |
| Form/config           | `<Form>` từ `next/form`; hỗ trợ `next.config.ts` với type `NextConfig`.                                                     | 15.0       |
| Observability/actions | `instrumentation.js` stable, `onRequestError`; `instrumentation-client`; Server Actions xóa action không dùng, ID khó đoán. | 15.0, 15.3 |
| Bundle/self-host/dev  | `serverExternalPackages`; tự dùng `sharp`; `expireTime`; static route indicator; HMR tái dùng fetch response.               | 15.0       |
| Middleware/routing    | Node.js runtime experimental rồi stable; `onNavigate`, `useLinkStatus`.                                                     | 15.2–15.5  |
| TypeScript/lint       | Typed routes stable; `PageProps`, `LayoutProps`, `RouteContext`; `next typegen`; `next lint` deprecated.                    | 15.5       |
| Auth                  | `forbidden()` và `unauthorized()` experimental.                                                                             | 15.1       |

## 9. Breaking changes khi lên 15

Các thay đổi cần sửa khi nâng từ 14 lên 15:

| Thay đổi                                                                                                    | Cần làm                                                                |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `cookies`, `headers`, `draftMode`, `params`, `searchParams` async                                           | `await` hoặc dùng `use()`; chạy codemod.                               |
| `fetch` mặc định `no-store`; `GET` Route Handler không cache                                                | Bỏ `no-store` dư thừa; thêm `force-cache` hoặc `force-static` nếu cần. |
| Node.js tối thiểu 18.18; `experimental-edge`; `@next/font`                                                  | Nâng Node; đổi sang `edge`; chuyển sang `next/font`.                   |
| `next/dynamic` bỏ prop `suspense`; `ssr: false` không dùng được trong Server Component                      | Chuyển component sang Client Component nếu cần `ssr: false`.           |
| `revalidateTag`/`revalidatePath` gọi trong render                                                           | Chuyển sang Server Action hoặc Route Handler.                          |
| `NextRequest.geo`/`ip`; `next/image` bỏ `squoosh`, đổi `Content-Disposition`, lỗi khi `src` có khoảng trắng | Dùng API hosting provider; kiểm tra cấu hình và đường dẫn ảnh.         |
| `force-dynamic` đặt `no-store`; Speed Insights auto-instrumentation bị bỏ; sitemap động bỏ `.xml`           | Rà cache; cài `@vercel/speed-insights`; cập nhật URL.                  |

## 10. Nhìn từ Next.js 16

Đối chiếu những gì 15 để lại và 16 thay đổi:

| Chủ đề           | Next.js 15                                              | Next.js 16                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request APIs     | Async, còn đường đồng bộ kèm warning                    | Bỏ hẳn truy cập đồng bộ                                                                                                                                                                                                |
| Cache/PPR        | `no-store` mặc định; `use cache` experimental; PPR flag | Cache Components; `use cache` stable; bỏ flag PPR                                                                                                                                                                      |
| Turbopack        | Dev stable, build beta                                  | Mặc định cho dev và build; `--webpack` để opt-out                                                                                                                                                                      |
| Middleware       | Edge mặc định; Node.js middleware stable từ 15.5        | `proxy.ts` chạy Node.js; `middleware.ts` deprecated cho Edge                                                                                                                                                           |
| React/compiler   | React 19 stable; React Compiler experimental            | React 19.2 canary; React Compiler stable                                                                                                                                                                               |
| Lint/cache API   | `next lint` deprecated; `revalidateTag` một tham số     | Bỏ `next lint`; `revalidateTag` cần `cacheLife`; thêm `updateTag`, `refresh`                                                                                                                                           |
| `next/image`     | Nhiều mặc định cũ                                       | `qualities` mặc định `[75]`; `minimumCacheTTL` 4 giờ; bỏ 16 khỏi `imageSizes`; query string cần `localPatterns`; chặn local IP; tối đa 3 redirect                                                                      |
| Removals/yêu cầu | Node 18.18+                                             | AMP, runtime config, `next lint` bị bỏ; Node 20.9+; TypeScript 5.1+                                                                                                                                                    |
| Build/khác       | Turbopack build beta                                    | Turbopack mặc định; bỏ số liệu `size`/`First Load JS`; dev/build dùng output riêng; parallel routes cần `default.js`; `cacheComponents` cần Node runtime; bỏ `runtime` segment config; scroll behavior không tự ghi đè |

Dòng 16.5 (16.5.1, 10/12/2026) tập trung vào tốc độ build Turbopack, `use cache: remote` xuyên deployment, `next build --analyze`, dọn disk cache tự động và prefetch theo link. Mô hình cốt lõi không đổi so với 16.0.

## 11. Nếu đang ở 14, nên làm gì

- Xác định mục tiêu: học để hiểu hay nâng cấp dự án thật. Hai việc cần tốc độ khác nhau.
- Nâng cấp dự án thật: đi qua 15.5 trước, không nhảy thẳng 14 → 16. 15.5 có deprecation warning cho 16 và thư viện bên thứ ba đã ổn định hơn 15.0.
- Chạy `npx @next/codemod@canary upgrade latest`; sau đó chạy codemod `next-async-request-api` nếu còn `cookies()`, `headers()`, `params` đồng bộ.
- Rà `fetch` và Route Handler: bỏ `no-store` dư thừa, thêm `force-cache`/`force-static` ở chỗ cần cache.
- Kiểm tra thư viện bên thứ ba trước khi lên 15.0; ưu tiên bản đã hỗ trợ React 19.
- Trước khi lên 16: nâng Node 20.9+, TypeScript 5.1+, chuyển `next lint` sang ESLint CLI, bỏ AMP và runtime config, sửa `revalidateTag` một tham số, kiểm tra `next/image` quality và query string.
- Nếu dùng `middleware` Edge: 16 vẫn còn `middleware.ts` cho Edge nhưng deprecated; chỉ chuyển sang `proxy.ts` khi logic chạy được trên Node.js.
- Nếu dùng PPR/`use cache` experimental: đọc hướng dẫn migrate sang Cache Components; giữ bản 15 canary hiện tại nếu chưa migrate xong.
- Nếu có custom webpack: thử `next build --webpack` trên 16 trước; nếu không, chuyển cấu hình sang Turbopack.
- Dự án mới: 16.5 nếu các thư viện đã hỗ trợ; 15.5 nếu cần ít thay đổi.
- Seatly hiện ghim `next@15.5.29` và `react@19.3.1` trong `apps/web/package.json`; nâng lên 16 là quyết định riêng, chưa được ghi trong tài liệu này.

## Nguồn tham khảo

- Blog chính thức: Next.js 15 (21/10/2024), 15.1–15.5, Next.js 16 (21/10/2025).
- Upgrade guide Next.js 15 và 16; API docs [`after`](https://nextjs.org/docs/app/api-reference/functions/after), [`cacheComponents`](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents), [`use cache`](https://nextjs.org/docs/app/api-reference/directives/use-cache), [`forbidden`](https://nextjs.org/docs/app/api-reference/functions/forbidden).
- Các mốc ngày và hành vi lấy từ các nguồn trên, đối chiếu ngày 13/12/2026.
- Tài liệu không quyết định nâng cấp Seatly lên 16; chỉ tổng hợp và so sánh.

## Điểm chưa rõ

- Chưa đánh giá tác động cụ thể lên Seatly; mới chỉ đối chiếu phiên bản trong `apps/web/package.json`.
- Chưa kiểm chứng từng thay đổi nhỏ của 15.2–15.5; tài liệu giữ các mục ảnh hưởng code.
- Các bản 16.x sau 16.5.1 có thể thay đổi hành vi và yêu cầu; PPR/Cache Components còn tiến hóa.
- Số liệu benchmark trong blog của Vercel không phải đo độc lập.

## Liên quan

- [Bộ tài liệu tham khảo Next.js cho Seatly](reference-nextjs-overview.md)
- [Nâng cấp Next.js 14 lên 15](guide-nextjs-upgrade-14-to-15.md)
- [Bản đồ workspace](../architecture/architecture-workspace-map.md).
- `apps/web/package.json`.
- [Next.js 15 blog](https://nextjs.org/blog/next-15)
- [Next.js 16 blog](https://nextjs.org/blog/next-16)
- [Upgrade guide 15](https://nextjs.org/docs/app/guides/upgrading/version-15)
- [Upgrade guide 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
