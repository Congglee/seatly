---
title: Bộ tài liệu tham khảo Next.js cho Seatly
type: knowledge
status: active
updated: 2026-12-26
---

# Bộ tài liệu tham khảo Next.js cho Seatly

> TL;DR: Đây là điểm bắt đầu của bộ tài liệu Next.js trong `.zen/knowledge/nextjs/`. Nội dung được lọc từ ghi chú học tập cá nhân về Next.js, bỏ chi tiết nghiệp vụ của dự án quán ăn mẫu và các pattern không phù hợp với Seatly, rồi tổng hợp thành kiến thức framework dùng chung: App Router, Server/Client Components, rendering và caching, Route Handlers/BFF, middleware và phân quyền, phiên đăng nhập/refresh, client state, form/CRUD, realtime, parallel/intercepting routes, i18n, SEO, UI/asset, hiệu năng/bundle, nâng cấp và deploy. Đọc theo lộ trình ở mục 3.

## 1. Mục đích và phạm vi

Bộ tài liệu phục vụ việc phát triển `apps/web` của Seatly và việc tra cứu Next.js App Router. Nội dung chỉ giữ kiến thức có thể tái sử dụng:

- Kiến thức Next.js 14/15 và React 19: file conventions, Server/Client Components, rendering, caching, navigation, metadata, Route Handlers, middleware, image/font, build.
- Mẫu tích hợp phù hợp với Seatly: BFF Route Handlers giữ token trong cookie `HttpOnly`, TanStack Query cho server state, Socket.IO client, form `react-hook-form` + Zod + shadcn/ui, `next-intl` (tài liệu tham khảo), SEO Metadata API, tối ưu bundle và deploy Vercel.
- Quy tắc kỹ thuật rút ra từ các lỗi thực tế: hydration mismatch, Router Cache cũ, build cache, `useSearchParams` thiếu `Suspense`, slot thiếu `default.tsx`, refresh token loop, socket khởi tạo trước khi đăng nhập.

Không đưa vào bộ này:

- Chi tiết nghiệp vụ, schema hay luồng sản phẩm của dự án quán ăn trong tài liệu học tập; sản phẩm Seatly do [context-seatly-business.md](../domain/context-seatly-business.md), [rules-business-rules.md](../domain/rules-business-rules.md) và [use-cases-core-flows.md](../domain/use-cases-core-flows.md) sở hữu.
- Tên codebase tham chiếu nội bộ, đường dẫn tuyệt đối, session ID hoặc thông tin máy cá nhân (theo `.zen/AGENTS.md` §8.1).
- Nội dung đã có ở tài liệu khác: so sánh phiên bản Next.js 15/16 ở [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md), kiến trúc auth Seatly ở [architecture-authentication.md](../architecture/architecture-authentication.md), bản đồ workspace ở [architecture-workspace-map.md](../architecture/architecture-workspace-map.md), kiến thức NestJS ở [reference-nestjs-overview.md](../nestjs/reference-nestjs-overview.md).

## 2. Bối cảnh Seatly đang dùng

Các dữ kiện dưới đây là **Observed** từ `apps/web` ngày 26/12/2026 và có thể thay đổi theo code:

- `apps/web` ghim `next@15.5.29`, `react@19.3.1`, `react-dom@19.3.1`, TypeScript `5.9.3`; App Router, Tailwind CSS 4, shadcn/ui, Phosphor Icons, TanStack Query, Socket.IO client, UploadThing upload component.
- Web đóng vai trò BFF: browser gọi same-origin `/api/*`; token nhân viên nằm trong cookie `HttpOnly` (`accessToken`, `refreshToken`), không lưu `localStorage`; backend NestJS là nơi kiểm tra quyền và tenant cuối cùng.
- `middleware.ts` chỉ kiểm tra sự hiện diện của cookie để điều hướng thô; kiểm tra role và profile nằm ở server guard trong layout/page; backend vẫn bắt buộc kiểm tra lại.
- Một số pattern trong tài liệu học tập không được sao chép vào Seatly: lưu token song song ở `localStorage` và cookie, dùng middleware làm lớp phân quyền duy nhất, dựng CRUD bằng dữ liệu client cho trang cần SEO, hoặc dùng `--force` để bỏ qua peer dependency. Các tài liệu dưới đây ghi rõ lựa chọn phù hợp.
- Seatly hiện chưa dùng `next-intl` và chưa dùng Zustand; hai chủ đề này vẫn có trong bộ tài liệu như kiến thức tham khảo, không phải tính năng đã triển khai.

## 3. Lộ trình đọc gợi ý

| Giai đoạn                     | Đọc trước                                                                                                                                                                                                                                    | Mục tiêu                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Nắm nền tảng App Router       | [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md), [Rendering và caching](./concept-nextjs-rendering-and-caching.md)                                                                                   | Tổ chức route, chọn ranh giới client/server, hiểu static/dynamic/cache    |
| Làm BFF và phiên đăng nhập    | [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md), [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md), [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)              | Viết Route Handler an toàn, guard đúng lớp, xử lý refresh/lock/logout     |
| Làm dữ liệu, form và realtime | [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md), [Form và CRUD UI](./pattern-nextjs-forms-and-crud-ui.md), [Realtime với Socket.IO](./pattern-nextjs-realtime-socketio.md)                                              | Query key/invalidation, form/dialog/upload, socket lifecycle và reconnect |
| Làm modal, i18n, SEO          | [Parallel/intercepting routes](./pattern-nextjs-parallel-intercepting-routes.md), [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md), [SEO và Metadata](./pattern-nextjs-seo-metadata.md)                                              | Modal có URL, đa ngôn ngữ, metadata/canonical/sitemap                     |
| Trước khi nâng cấp và deploy  | [UI, asset và style](./guide-nextjs-styling-assets-and-ui.md), [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md), [Nâng cấp 14 → 15](./guide-nextjs-upgrade-14-to-15.md), [Deploy Vercel](./guide-nextjs-deployment-vercel.md) | Font/ảnh/theme/accessibility, bundle, breaking change, môi trường deploy  |

Không bắt buộc đọc tuyến tính; mỗi tài liệu tự chứa và chỉ link sang nơi cần khi liên quan.

## 4. Bản đồ tài liệu

| Tài liệu                                                                                           | Trả lời câu hỏi                                                                                                      |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [runtime-nextjs-15-16.md](./runtime-nextjs-15-16.md)                                               | So sánh Next.js 15/14 trong bối cảnh Next.js 16: async request APIs, cache mặc định, Turbopack, PPR, breaking change |
| [concept-nextjs-app-router-and-components.md](./concept-nextjs-app-router-and-components.md)       | Folder/route conventions, layout, nhóm route, dynamic segment, Server/Client Components, RSC payload, hydration      |
| [concept-nextjs-rendering-and-caching.md](./concept-nextjs-rendering-and-caching.md)               | Static/dynamic/ISR, bốn lớp cache, `fetch`/tag/revalidate, build cache, `useSearchParams` + `Suspense`               |
| [pattern-nextjs-route-handlers-and-bff.md](./pattern-nextjs-route-handlers-and-bff.md)             | Route Handler GET/POST/FormData, cookie, proxy sang backend, envelope/status lỗi, timeout, upload                    |
| [pattern-nextjs-middleware-and-authorization.md](./pattern-nextjs-middleware-and-authorization.md) | `middleware.ts`, `matcher`, redirect, guard trong layout/page, vì sao middleware không phải lớp bảo mật              |
| [pattern-nextjs-auth-session-refresh.md](./pattern-nextjs-auth-session-refresh.md)                 | Cookie `HttpOnly`, refresh rotation, singleflight/Web Lock, retry 401 một lần, logout, Router Cache/auth state       |
| [pattern-nextjs-client-state-and-data.md](./pattern-nextjs-client-state-and-data.md)               | TanStack Query provider/query key/invalidation, `isPending`/`isFetching`, Context vs Zustand, hydration              |
| [pattern-nextjs-forms-and-crud-ui.md](./pattern-nextjs-forms-and-crud-ui.md)                       | RHF + Zod + shadcn, dialog thêm/sửa, reset form, Select controlled, table/pagination, upload ảnh preview             |
| [pattern-nextjs-realtime-socketio.md](./pattern-nextjs-realtime-socketio.md)                       | Socket.IO client singleton/lifecycle, token qua BFF, backoff/reconnect, event → invalidate query, kick/role          |
| [pattern-nextjs-parallel-intercepting-routes.md](./pattern-nextjs-parallel-intercepting-routes.md) | Slot `@modal`, `default.tsx`, cú pháp intercepting, modal có URL, lỗi build và giới hạn `router.back()`              |
| [pattern-nextjs-i18n-next-intl.md](./pattern-nextjs-i18n-next-intl.md)                             | next-intl có routing vs cookie, `routing.ts`/`request.ts`, `setRequestLocale`, navigation wrapper, lỗi thường gặp    |
| [pattern-nextjs-seo-metadata.md](./pattern-nextjs-seo-metadata.md)                                 | `metadata`/`generateMetadata`, shallow merge, OG/Twitter, `robots.ts`, `sitemap.ts`, icon và giới hạn SEO            |
| [guide-nextjs-styling-assets-and-ui.md](./guide-nextjs-styling-assets-and-ui.md)                   | Tailwind/shadcn, `next/font`, `next/image` + `remotePatterns`, theme, loader, accessibility, hydration               |
| [guide-nextjs-performance-and-bundle.md](./guide-nextjs-performance-and-bundle.md)                 | Bundle analyzer, tách client/server utils, Lighthouse, ảnh/font, skeleton, quy trình đo và kiểm tra                  |
| [guide-nextjs-upgrade-14-to-15.md](./guide-nextjs-upgrade-14-to-15.md)                             | Quy trình codemod, async request APIs, React 19 peer, next-intl 3.24, Radix title, kiểm chứng sau nâng cấp           |
| [guide-nextjs-deployment-vercel.md](./guide-nextjs-deployment-vercel.md)                           | Biến môi trường, build-time fetch, monorepo, cache/CDN, region/latency, OAuth redirect, smoke test                   |

## 5. Nguyên tắc biên soạn và cập nhật

- Đây là stable knowledge: cập nhật trực tiếp khi framework hoặc quy ước dự án thay đổi; không thêm audit/dated research vào đây.
- Khi thêm tài liệu mới vào `nextjs/`, giữ tên `<type>-<slug>.md`, frontmatter tối thiểu (`title`, `type: knowledge`, `status: active`, `updated`) và cập nhật bảng ở mục 4 nếu là chủ đề độc lập đáng đọc.
- Không ghi tên codebase tham chiếu, đường dẫn tuyệt đối, session ID hay credential vào tài liệu.
- Phân loại claim khi cần: hành vi framework được ghi theo tài liệu/chuyến ghi chú học tập và cần đối chiếu tài liệu chính thức khi khác phiên bản; cấu hình Seatly là **Observed**; điểm chưa kiểm chứng ghi **Unknown** thay vì đoán.
- Khi phiên bản Next.js khác nhau dẫn tới hành vi khác nhau, ghi rõ `Next.js 14` hay `Next.js 15`; phần so sánh 15/16 giữ ở [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md), không lặp lại.

## 6. Liên quan

- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
- [Bảo mật, xác thực và phiên trong Seatly](../architecture/architecture-authentication.md)
- [Màn hình và luồng trình diễn Seatly](../product/reference-frontend-pages.md)
- [Bộ tài liệu tham khảo NestJS cho Seatly](../nestjs/reference-nestjs-overview.md)
- [Lộ trình triển khai Seatly](../product/roadmap-implementation.md)
