---
title: Đa ngôn ngữ trong Next.js App Router với next-intl
type: knowledge
status: active
updated: 2026-12-26
---

# Đa ngôn ngữ trong Next.js App Router với next-intl

> TL;DR: `next-intl` có hai kiến trúc: **không routing** (một URL, locale đọc từ cookie/hard-code, đổi ngôn ngữ bằng cookie nhưng root layout dùng `cookies()` nên dễ kéo toàn bộ site sang dynamic) và **có routing** (`app/[locale]/...`, URL `/vi`, `/en`, tốt cho SEO và static theo locale nhưng phức tạp hơn). Với routing, cấu hình gói gọn trong `src/i18n/routing.ts` + `src/i18n/request.ts`, middleware của next-intl phải nối vào middleware hiện có, gọi `setRequestLocale(locale)` để giữ static rendering, và dùng đúng navigation wrapper của next-intl.

## 1. Chọn kiến trúc

| Tiêu chí         | Không routing (cookie)                                       | Có routing (`[locale]`)                                            |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| URL              | Một URL duy nhất cho mọi ngôn ngữ                            | `/vi/...`, `/en/...`; URL riêng từng locale                        |
| SEO đa ngôn ngữ  | Hạn chế, khó index từng bản                                  | Tốt, có canonical/alternates theo locale                           |
| Static rendering | Root layout đọc cookie → thường dynamic toàn site            | Có thể static từng locale nếu gọi `setRequestLocale` đúng          |
| Độ phức tạp      | Thấp, phù hợp app nội bộ ít đổi ngôn ngữ                     | Cao hơn: middleware, segment, navigation wrapper, slug theo locale |
| Chuyển ngôn ngữ  | Server Action ghi cookie rồi re-render                       | `router.replace(pathname, { locale })` + `router.refresh()`        |
| Phạm vi hiện tại | **Seatly hiện chưa dùng i18n**; giao diện tiếng Việt cố định | Tài liệu tham khảo nếu sản phẩm cần đa ngôn ngữ có URL riêng       |

## 2. Cấu hình `next-intl` có routing

Cấu trúc thư mục chuẩn:

```text
src/i18n/
  routing.ts   // defineRouting + createNavigation (Link, redirect, usePathname, useRouter)
  request.ts   // getRequestConfig: resolve locale + nạp messages
messages/
  vi.json
  en.json
src/app/
  [locale]/
    layout.tsx
    page.tsx
  api/       // BFF đặt ngoài [locale] để không bị 404 theo locale
```

```ts
// src/i18n/routing.ts
import { createNavigation } from 'next-intl/navigation'
import { defineRouting } from 'next-intl/routing'
import { defaultLocale, locales } from '@/config'

export const routing = defineRouting({ locales, defaultLocale })

export const { Link, redirect, usePathname, useRouter } = createNavigation(routing)
```

```ts
// src/i18n/request.ts
import { getRequestConfig } from 'next-intl/server'
import { routing } from '@/i18n/routing'

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale

  if (!locale || !routing.locales.includes(locale as never)) {
    locale = routing.defaultLocale
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  }
})
```

- Đường dẫn import message phụ thuộc vị trí file (`src/i18n/request.ts` cần `../../messages`, khác với file cấu hình cũ đặt ngay dưới `src/`).
- `locale` nên có type hẹp (`Locale`) thay vì `as any`; validate cookie/param trước khi `import()` file message để tránh path traversal hoặc lỗi động.
- Plugin `createNextIntlPlugin()` trong `next.config.ts` (Next 15 hỗ trợ trực tiếp TypeScript config). Nếu bọc thêm `@next/bundle-analyzer`, đặt `withBundleAnalyzer` ở lớp ngoài cùng để đo đúng cả `next-intl`.

### Root layout, static rendering và metadata

```tsx
// src/app/[locale]/layout.tsx
import { notFound } from 'next/navigation'
import { getMessages, setRequestLocale } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import { routing } from '@/i18n/routing'

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }))

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!routing.locales.includes(locale as never)) notFound()

  setRequestLocale(locale) // gọi sớm trước getTranslations/getMessages
  const messages = await getMessages()

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
```

- Gọi `setRequestLocale(locale)` ở **đầu thân** mọi layout/page server có dịch, trước `getTranslations`/`getMessages`; thiếu bước này các API dịch có thể đọc locale qua headers/cookies và làm route dynamic. Với route động như `[slug]`, cần `generateStaticParams` riêng kết hợp locale.
- Validate locale không hợp lệ bằng `notFound()` ở root `[locale]/layout.tsx`; không cần lặp lại ở mọi layout con.
- Metadata theo locale: dùng `generateMetadata` với `getTranslations({ locale, namespace })`; `metadata` tĩnh chỉ phù hợp trang không đổi theo ngôn ngữ. Xem [SEO và metadata](./pattern-nextjs-seo-metadata.md).
- Trong Server Component async dùng `getTranslations`; `useTranslations` dùng được trong Client Component và Server Component không async. `useLocale()` trả locale hiện tại ở client.
- TypeScript: khai báo `global.d.ts` với `interface IntlMessages extends typeof en`; type chỉ kiểm tra key có trong file mẫu nên vẫn cần đảm bảo các file locale khác đủ key (có thể thêm script kiểm tra).
- Validate form đa ngôn ngữ: cho Zod trả về **message key** (`"required"`, `"invalidEmail"`) rồi dịch qua namespace lỗi bằng `useTranslations`; không áp dụng cho message thô backend trả (backend có thể trả message đã địa phương hóa hoặc mã lỗi riêng).

## 3. Middleware và điều hướng

- `createMiddleware(routing)` của `next-intl/middleware` phải nối vào `src/middleware.ts` hiện có; mọi nhánh đi tiếp trả `NextResponse`/response của next-intl, redirect dùng `NextResponse.redirect(new URL(\`/${locale}/...\`, request.url))`. Matcher tối thiểu `['/', '/(vi|en)/:path*']`(hoặc regex theo`routing.locales`), đồng thời khớp các path auth `/manage`, `/login` có prefix locale.
- Không ghép chuỗi thiếu locale (`'/login'`, `'/'`) khi redirect; đọc locale từ cookie `NEXT_LOCALE` hoặc param, fallback `defaultLocale`, validate trước khi ghép URL. Tuyệt đối không để `'/undefined/login'`.
- `Link`, `useRouter`, `usePathname`, `redirect` lấy từ `createNavigation(routing)` (file `routing.ts`), không trộn `usePathname` của next-intl với `useRouter` của `next/navigation` hoặc ngược lại — điều hướng có thể im lặng không đổi locale/URL.
- `usePathname` của next-intl trả path **đã bỏ prefix locale** (`/en/items` → `/items`); đừng tự `pathname.replace('/en', '/vi')`. Đổi ngôn ngữ:

```ts
const pathname = usePathname()
router.replace(pathname, { locale: nextLocale })
router.refresh()
```

`router.replace(pathname, { locale })` không tự giữ query string nếu không xử lý; nếu query quan trọng, truyền kèm/ghép lại. `router.refresh()` giúp bỏ Router Cache cũ sau khi đổi locale.

- `redirect` của next-intl ở server nhận object `{ href, locale }` (ví dụ `redirect({ href: '/login', locale })`); không truyền string trơn như `redirect()` của Next. Trong middleware dùng `NextResponse.redirect`.
- `useSearchParams`, `useParams` vẫn lấy từ `next/navigation` (không có wrapper i18n), và component dùng `useSearchParams` phải bọc `Suspense`.

## 4. Kiểu không routing (cookie)

- Một file `src/i18n.ts` (hoặc `request.ts`) dùng `getRequestConfig()` đọc cookie (hoặc hằng locale) trả `{ locale, messages }`; bọc `NextIntlClientProvider` với messages tương ứng.
- Đổi ngôn ngữ bằng Server Action/Route Handler ghi cookie, sau đó `revalidatePath`/điều hướng cho UI cập nhật; phải validate cookie trước khi `import()` messages.
- Vì root layout đọc cookie bằng `cookies()`, toàn bộ route bên dưới chuyển sang dynamic (ký hiệu `ƒ`); nếu chỉ cần một ngôn ngữ cố định thì có thể hard-code locale, còn muốn static/SEO đa ngôn ngữ nên chọn routing.

## 5. Slug, nội dung và lỗi thường gặp

- Slug đẹp không chứa ký tự cần URL-encode phức tạp: dạng `slugify(name)-i.<id>` với `.` là ký tự an toàn; không dùng dấu `=` phân cách vì dễ bị encode `%3D`. ID trong slug là nguồn tra cứu ổn định; giữ cùng cách sinh slug ở link, modal, metadata.
- **Lỗi redirect thiếu locale**: `/login`, `/manage` không prefix → 404 hoặc vòng lặp; áp dụng cho cả redirect trong middleware, route handler và client.
- **Middleware không chạy**: kiểm tra `config.matcher`; `/login` không khớp matcher mặc định nếu không thêm. Với i18n routing, API đặt trong `[locale]` sẽ 404 khi gọi `/api/...`.
- **`useSearchParams` + `Suspense` che nội dung tĩnh**: khi component đọc `useSearchParams` nằm trong `Suspense`, toàn subtree có thể bị CSR bailout và HTML tĩnh rỗng dù route vẫn báo static. Với banner/filter cần có trong HTML, dùng loader nhận params gián tiếp hoặc kiểm tra HTML thực trong `.next/server/app` thay vì tin nhãn build. Đây là bẫy hay gặp với thanh đổi ngôn ngữ dùng `usePathname` + `useSearchParams`.
- **Phiên bản**: bản next-intl 3.17.2 từng gây prefetch 500 ở production cho parallel/intercepting routes; 3.24.0 trong ghi chú đã xử lý (repo sau dùng `^3.25.1`). Ngoài ra cấu trúc `i18n.ts`/`navigation.ts` cũ đã chuyển sang `i18n/routing.ts` + `i18n/request.ts`, `unstable_setRequestLocale` → `setRequestLocale`, import `@/i18n/navigation` → `@/i18n/routing`. Xem [nâng cấp 14 → 15](./guide-nextjs-upgrade-14-to-15.md) cho checklist nếu dự án đang dùng cấu trúc cũ.

## 6. Hiện trạng Seatly (Observed)

- Chưa cài `next-intl`, chưa có segment `[locale]`, toàn bộ giao diện tiếng Việt; root layout khai báo `<html lang="vi">`; middleware chỉ khớp `['/', '/manage', '/manage/:path*']`. Bộ tài liệu này là tham chiếu nếu sau này phát sinh nhu cầu đa ngôn ngữ; thêm i18n sẽ là thay đổi kiến trúc route/middleware cần quyết định riêng, không tự thực hiện.

## 7. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md)
- [SEO và metadata](./pattern-nextjs-seo-metadata.md)
- [Parallel/intercepting routes](./pattern-nextjs-parallel-intercepting-routes.md)
- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
