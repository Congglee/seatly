---
title: Style, font, ảnh, theme và UX trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-26
---

# Style, font, ảnh, theme và UX trong Next.js App Router

> TL;DR: Tailwind + shadcn/ui + CSS variables là nền UI; `next/font` tải font lúc build để tránh layout shift; `next/image` tối ưu ảnh nhưng phải khai báo `images.remotePatterns` hẹp và có `alt`, kích thước phù hợp. Theme tối/sáng dùng `next-themes` với `suppressHydrationWarning` trên `<html>`. Loading nên có TopLoader toàn cục, `loading.tsx`/`Suspense`, skeleton cho lần tải đầu và spinner cho mutation. Dialog/Sheet của Radix luôn cần `Title`/`Description` — dùng `sr-only` thay vì `hidden`. Trang nội dung tĩnh (điều khoản, chính sách) nên là Server Component trong route công khai.

## 1. Tailwind, shadcn/ui và tổ chức CSS

- Root layout import `globals.css` một lần; Tailwind dùng layer `base`, `components`, `utilities`. `@tailwindcss/postcss` cho Tailwind 4; shadcn/ui đặt component trong `src/components/ui`, component nghiệp vụ trong folder route (`_components`) hoặc `components/`.
- Biến màu/theme (chart, sidebar, primary…) khai báo trong `globals.css`; dùng `cn()` (`clsx` + `tailwind-merge`) cho class động để class sau ghi đè đúng. Không viết CSS-in-JS runtime nếu không cần; CSS Modules chỉ cho style cục bộ đặc thù.
- Khi chạy `shadcn add`, kiểm tra file UI có bị ghi đè tùy biến không; custom component như `CommandItem` có thể có class dựa trên `data-*` không khớp trạng thái disabled thực tế, cần sửa tận gốc thay vì vá từng chỗ dùng.

## 2. Font

```tsx
// app/layout.tsx
import { Geist } from 'next/font/google'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
// <html className={cn('font-sans', geist.variable)}>
```

- `next/font/google` tải và self-host font lúc build (không gọi Google Fonts runtime), tự sinh fallback metrics giảm CLS; chọn `subsets` cần thiết, `weight`/`style` tối thiểu, dùng biến CSS (`variable`) nếu còn font local khác.
- Local font dùng `next/font/local` với đường dẫn tương đối và khai báo weight; đặt file font cạnh module/app khi cần. Không tự chèn `<link>` Google Fonts thủ công trừ khi có lý do đặc biệt.

## 3. Ảnh và `next/image`

- Ảnh trong `public/` dùng src tuyệt đối `/...`; ảnh remote phải khai báo `images.remotePatterns` trong `next.config.ts` (protocol, hostname, port, pathname). Trường bỏ trống được coi là wildcard, nên khai báo càng hẹp càng tốt; production chỉ để domain thật dùng, ưu tiên HTTPS, pathname `/uploads/**` thay vì `/**`.
- Luôn có `alt`; dùng `width`/`height` hoặc `fill` + container có kích thước rõ ràng. Ảnh quan trọng trên màn hình đầu (hero/logo) thêm `priority`/`fetchPriority`; ảnh dưới màn hình dùng `loading="lazy"` (mặc định) và `sizes` đúng để tạo srcset hợp lý. `quality` mặc định 75; chỉ tăng khi thực sự cần vì tăng dung lượng.
- `next/image` không thay thế kiểm tra file gốc: kích thước ảnh quá lớn, ảnh thiếu chiều cao gây CLS, hoặc host bị chặn sẽ gây lỗi runtime. Wrapper `DishImageUpload`/avatar phải reset preview đúng khi đóng dialog.

## 4. Theme tối/sáng và hydration

- `next-themes` `ThemeProvider` là Client Component bọc quanh `children` từ Server layout; đặt `suppressHydrationWarning` trên `<html>` (không phải `<body>`) để tránh cảnh báo do script đổi class trước khi React hydrate.
- Không render icon/theme khác nhau giữa server và client bằng cách đọc `window`/`localStorage` trong render; nếu cần, mount sau (`useEffect`) hoặc chấp nhận chỗ trống rồi cập nhật.
- `suppressHydrationWarning` chỉ tắt cảnh báo, không che lỗi logic; với menu/auth, hãy truyền profile từ Server Component xuống thay vì đọc token ở client.

## 5. Loading, spinner và toast

- `nextjs-toploader` đặt một lần trong root layout, `color="var(--primary)"` để tự đổi theo theme; `showSpinner={false}` nếu muốn thanh mảnh. TopLoader chỉ báo điều hướng, không thay thế `loading.tsx`/`Suspense`.
- Route chậm nên có `loading.tsx` hoặc `<Suspense fallback={skeleton}>` đặt đúng vùng; nút submit dùng spinner cạnh chữ khi `mutation.isPending` và disable nút để chặn bấm lặp.
- Skeleton dùng cho lần đầu chưa có dữ liệu (`isPending`), không dùng `isFetching` cho toàn bảng vì mỗi lần refetch nền sẽ làm giao diện nhấp nháy. `loading.tsx` của vùng `manage` giúp chuyển trang không bị treo cảm giác.
- Toast (Sonner) đặt `Toaster` một lần gần root; gọi toast từ component sau khi mount hoặc sau một nhịp nếu toast ngay trong effect đầu tiên có thể mất do `Toaster` chưa kịp đăng ký listener. Lỗi form/validation nên hiển thị cạnh field, không chỉ toast.

## 6. Dialog, accessibility và trạng thái rỗng

- Radix Dialog/Sheet **bắt buộc** có `DialogTitle`/`SheetTitle` (và nên có Description) để tạo accessible name; thiếu chỉ lỗi khi component mở và không thấy trên build. Ẩn tiêu đề trực quan bằng `sr-only` thay vì `hidden`/`display:none` để screen reader vẫn đọc được.
- Nội dung dialog dài cần `max-h-full overflow-auto` trên `DialogContent`; dialog có form nên giữ label, `type="button"` cho nút không submit, focus vào first field hợp lý.
- Icon-only button cần `aria-label`; trạng thái đang tải/disabled phản ánh trong text hoặc `aria-busy`; ảnh có `alt`; không nằm trong chính sách sản phẩm chi tiết nhưng là chuẩn tối thiểu.
- Mỗi danh sách có trạng thái rỗng rõ ràng (“Chưa có món”, “Chưa có đơn”) và lỗi có nút thử lại; tránh bảng trắng không thông báo. Trang đăng nhập/403/404 dùng thông điệp tiếng Việt thân thiện, không lộ stack.

## 7. Trang nội dung tĩnh và điều hướng

- Trang giới thiệu/điều khoản/chính sách đặt trong route group công khai (ví dụ `app/(public)/...`) là Server Component thuần, không cần `"use client"`, HTML tĩnh tốt cho SEO. Dùng `Link` của Next (hoặc wrapper next-intl nếu có i18n) thay `<a>` nội bộ; link ngoài thêm `rel="noopener noreferrer"`; `prefetch={false}` cho trang ít ghé.
- Đổi route bằng folder/URL mới, tránh giữ trang logout/trung gian thừa nếu đã gộp vào luồng xử lý gọn; xóa route không còn tham chiếu và kiểm tra link nội bộ (`middleware`/tests) trước khi xóa.
- Ảnh QR/upload trong Seatly dùng canvas/client library; đảm bảo component sinh QR là Client Component, không chạy trong Server Component, và không render canvas trên server.

## 8. Hiện trạng Seatly (Observed)

- `apps/web/src/app/layout.tsx`: font `Geist` từ `next/font/google`, `NextTopLoader` (`color="var(--primary)"`, `showSpinner={false}`), `QueryProvider`, `ThemeProvider` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`), `Toaster`; `<html lang="vi" suppressHydrationWarning>`.
- `apps/web/next.config.ts` khai báo `transpilePackages: ['@seatly/shared']` và `images.remotePatterns` cho Unsplash, Pexels, api.qrserver.com và wildcard host UploadThing (`*.ufs.sh`, `*.ufs.io`); khi lên production cần rà lại danh sách host này. UI dùng Phosphor Icons và shadcn/ui; Tailwind CSS 4.

## 9. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Form và CRUD UI](./pattern-nextjs-forms-and-crud-ui.md)
- [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md)
- [SEO và metadata](./pattern-nextjs-seo-metadata.md)
- [Deploy Vercel](./guide-nextjs-deployment-vercel.md)
