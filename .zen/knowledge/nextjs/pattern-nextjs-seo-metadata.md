---
title: SEO và Metadata API trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-26
---

# SEO và Metadata API trong Next.js App Router

> TL;DR: Metadata khai báo bằng `export const metadata` hoặc `generateMetadata()` chỉ trong Server Component. Next.js merge metadata nông từng key, nên page khai báo `openGraph` sẽ ghi đè toàn bộ object cha — hãy dùng object nền dùng chung và spread. Luôn đặt canonical/OG URL tuyệt đối, tự sinh `robots.txt`/`sitemap.xml` bằng file convention, đánh dấu `noindex` cho trang riêng tư thay vì chặn crawl bằng `robots.txt`. SEO không phải là điểm Lighthouse 100 hay nhồi meta keywords; nội dung render server và trải nghiệm tải trang mới là nền tảng.

## 1. Metadata tĩnh và động

```tsx
// app/layout.tsx — metadata nền
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { default: 'Seatly', template: '%s | Seatly' },
  description: 'Mô tả ngắn, văn bản thuần cho trang chủ.',
}

// app/items/[slug]/page.tsx — Next.js 15: params là Promise
export const generateMetadata = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params
  const item = await getItemCached(slug)

  return {
    title: item.name,
    description: item.description,
    alternates: { canonical: `https://example.com/items/${slug}` },
  }
}
```

- `metadata`/`generateMetadata` không dùng được trong component có `"use client"`; tách `page.tsx` Server Component giữ metadata, còn logic tương tác nằm trong Client Component con.
- `title.template` áp cho page con, `title.default` dùng cho layout gốc; page không set field nào thì kế thừa field đó. `generateMetadata` chạy trước khi render page, nhận `params`, `searchParams` (Promise từ Next.js 15) và có thể dùng `parent` để đọc metadata cha.
- Nếu `generateMetadata` và `page` gọi cùng một API, bọc hàm fetch bằng `cache()` của React (dǐng theo request) hoặc để Next tự dedupe `fetch`; không gọi lặp hai lần.
- **Description văn bản thuần**: nếu nguồn là HTML, cắt bỏ thẻ bằng `html-to-text`/hàm thuần trên server, gộp khoảng trắng. Lưu ý `limits.maxInputLength` của `html-to-text` giới hạn HTML đầu vào; chọn ngưỡng đủ rộng với mô tả dài rồi tự truncate output. Không có độ dài nào đảm bảo Google giữ nguyên snippet; mục tiêu là câu ngắn, có thông tin, không nhồi từ khóa.
- Không xuất hiện dữ liệu người dùng/secret trong metadata (metadata có trong HTML công khai).

## 2. Open Graph, canonical và merge nông

```ts
export const baseOpenGraph = {
  type: 'website',
  siteName: 'Example',
  // url và images phải là URL tuyệt đối
} satisfies NonNullable<Metadata['openGraph']>

// Trong page:
export const metadata: Metadata = {
  openGraph: {
    ...baseOpenGraph,
    title: 'Tiêu đề chia sẻ',
    url: 'https://example.com/items/a',
    images: [{ url: 'https://example.com/og/item-a.png', width: 1200, height: 630, alt: 'Mô tả ảnh' }],
  },
  alternates: { canonical: 'https://example.com/items/a' },
}
```

- Next.js merge metadata **một cấp** (`title`, `description`, `openGraph`…), không merge sâu object lồng. Page chỉ set một phần `openGraph` sẽ thay cả object của layout; dùng `baseOpenGraph` và spread, hoặc đọc metadata cha.
- `openGraph.url` và `openGraph.images[].url`, `alternates.canonical` phải là URL tuyệt đối (kể cả scheme/host); nếu khó ghép tay có thể cấu hình `metadataBase` để Next resolve URL tương đối, nhưng phải kiểm tra HTML cuối cùng. Canonical nên self-referencing, đúng URL ngôn ngữ/phiên bản trang, không trỏ mọi trang về trang chủ.
- Khi set `openGraph`, Next.js tự điền `twitter:title/description/image` còn thiếu; vẫn nên khai báo `twitter` nếu cần card type riêng. Ảnh OG nên có kích thước ổn định và URL công khai, không cần đăng nhập.
- Trang đa ngôn ngữ: metadata theo locale dùng `generateMetadata` + `getTranslations`; canonical và OG URL gồm prefix locale; có thể bổ sung `alternates.languages` khi thật sự có URL từng ngôn ngữ.
- **Kiểm tra thực tế**: dùng “View Page Source” để chắc HTML server có thẻ meta; dùng Facebook Sharing Debugger (và công cụ preview tương ứng) để xem ảnh/title và clear cache; đổi metadata không phải lúc nào cũng được debugger cập nhật ngay.

## 3. Metadata files: icon, robots, sitemap

| File trong `app/`             | URL sinh ra    | Ghi chú                                                                |
| ----------------------------- | -------------- | ---------------------------------------------------------------------- |
| `favicon.ico`                 | `/favicon.ico` | Đặt ở gốc `app/`, không đặt trong `[locale]`                           |
| `icon.png` / `apple-icon.png` | icon tags      | Cùng quy tắc vị trí gốc; đổi icon nhớ xóa `.next`/hard refresh         |
| `robots.ts`                   | `/robots.txt`  | Export default `MetadataRoute.Robots`; `sitemap` phải là URL tuyệt đối |
| `sitemap.ts`                  | `/sitemap.xml` | Export default `MetadataRoute.Sitemap`; mặc định được cache            |

```ts
// app/sitemap.ts
import type { MetadataRoute } from 'next'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
  const items = await getPublicItems() // chỉ lấy trang public muốn index

  return [
    { url: `${base}/`, lastModified: new Date(/* ngày sửa thật */) },
    ...items.map((item) => ({
      url: `${base}/items/${item.slug}`,
      lastModified: item.updatedAt,
    })),
  ]
}
```

- Sitemap chỉ chứa trang public muốn Google index; không đưa trang login/quản trị/noindex vào. Nếu đa ngôn ngữ, sinh URL theo locale bằng `flatMap`/`reduce` (nhớ prefix locale).
- `lastModified` nên là ngày cập nhật thật của nội dung, không dùng `new Date()` mỗi lần build (làm crawler mất tin tưởng tín hiệu). Giới hạn sitemap: 50.000 URL hoặc 50MB; vượt ngưỡng dùng `generateSitemaps` chia file.
- `sitemap.ts` gọi API lúc build: backend phải chạy khi build; lỗi mạng có thể làm build fail hoặc sinh sitemap rỗng, cần xử lý rõ ràng. Trang private/noindex: dùng `robots: { index: false, follow: false }` trong metadata; **không** `Disallow` trong `robots.txt` nếu muốn crawler đọc được `noindex` (nếu bị chặn crawl, bot không thấy thẻ noindex và URL có thể vẫn xuất hiện trong kết quả). Trang trung gian OAuth/logout nên set `index: false`, vẫn có title/description cơ bản.

## 4. Giới hạn và hiểu lầm phổ biến

- `meta keywords` gần như bị Google bỏ qua; không phải yếu tố xếp hạng đáng đầu tư.
- Điểm Lighthouse SEO 100 chỉ kiểm tra các audit kỹ thuật cơ bản (title, meta description, robots, canonical…) trong HTML mẫu; **không** phản ánh thứ hạng, chất lượng nội dung, backlink hay trải nghiệm thực tế.
- HTML render server (Server Component hoặc dữ liệu fetch trước trong page) giúp bot thấy nội dung ngay; trang chỉ render client có thể mất nội dung trong HTML/crawl chậm. Kiểm tra bằng view-source/curl, không chỉ nhìn giao diện.
- `robots.txt` điều khiển crawl, `robots` metadata điều khiển index; không đồng nhất hai thứ. Canonical chỉ là gợi ý hợp nhất, không phải lệnh cấm index.
- Tối ưu ảnh/font, JS bundle, Core Web Vitals ảnh hưởng trải nghiệm và có thể ảnh hưởng xếp hạng; xem [hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md).

## 5. Hiện trạng Seatly (Observed)

- `apps/web/src/app` có file convention `icon.svg` và `layout.tsx` khai báo `export const metadata: Metadata` với title `Seatly` và description tiếng Việt; chưa có `generateMetadata`, `robots.ts`, `sitemap.ts` hay metadata riêng theo từng trang trong repo tại thời điểm rà soát. Root layout không đọc cookie nên không làm dynamic toàn site vì metadata.
- Màn hình quản trị `/manage/*` và luồng khách gắn phiên/QR; nếu bổ sung metadata/SEO cho trang công khai hoặc muốn giảm index trang nội bộ, cần chốt phạm vi sản phẩm trước khi thêm file metadata; không tự thêm `noindex` cho route nghiệp vụ khi chưa có yêu cầu.

## 6. Liên quan

- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
- [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md)
- [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md)
- [Deploy Vercel và môi trường](./guide-nextjs-deployment-vercel.md)
- [Màn hình và luồng trình diễn Seatly](../product/reference-frontend-pages.md)
