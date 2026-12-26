---
title: Triển khai Next.js lên Vercel và cấu hình môi trường
type: knowledge
status: active
updated: 2026-12-26
---

# Triển khai Next.js lên Vercel và cấu hình môi trường

> TL;DR: Vercel build và chạy Next.js; API backend là dịch vụ riêng phải truy cập được qua HTTPS công khai. Biến `NEXT_PUBLIC_*` được nhúng vào bundle lúc build và ai cũng đọc được — chỉ để URL/hằng công khai; secret không được có prefix này, không commit `.env`, mỗi môi trường khai báo biến trên nền tảng. Trang static/sitemap/metadata gọi API ngay lúc build nên backend phải sẵn sàng, không dùng `localhost`; đổi biến môi trường phải redeploy. Trước deploy hãy chạy `next build` + `next start` và smoke test, sau deploy kiểm tra metadata, đăng nhập/cookie Secure, upload, socket và độ trễ giữa các vùng.

## 1. Mô hình triển khai

- **Web Next.js** (Seatly: `apps/web`) chạy trên Vercel hoặc hosting Node tương thích; **API NestJS** (`apps/api`) là dịch vụ riêng, public HTTPS. Browser chỉ gọi same-origin `/api/*` của Next.js BFF; Next.js server gọi API backend qua URL nội bộ/công khai.
- Preview deployment, staging và production nên có cấu hình biến môi trường, tài khoản nhận tiền/khóa/URL callback riêng; không dùng chung secret giữa các môi trường.
- Trạng thái deploy thực tế (nhà cung cấp, URL, migration đã chạy) thuộc nguồn vận hành/README, không phải tài liệu này; tài liệu chỉ tổng hợp nguyên tắc cấu hình Next.js.

## 2. Biến môi trường

- Trên Next.js, `NEXT_PUBLIC_*` được thay thế/inline vào bundle client lúc build (và cũng có ở server). Bất kỳ ai mở DevTools đều đọc được; **không** đặt secret, token, mật khẩu, connection string vào biến `NEXT_PUBLIC_*`.
- Biến không có prefix `NEXT_PUBLIC_` chỉ có trên server (Route Handler, Server Component, `next.config.ts`…). Trên client `process.env` chỉ chứa các biến public; không destructure `process.env` động vì Next.js thay thế tham chiếu tĩnh lúc build (`process.env.NEXT_PUBLIC_API_URL`).
- Validate biến môi trường bằng Zod ở module config dùng chung (Seatly: `apps/web/src/config/environment.ts` kiểm tra `NODE_ENV`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`) để thiếu/sai URL fail sớm khi build/khởi động thay vì lỗi 500 mơ hồ lúc runtime.
- Thêm `.env`, `.env.*` vào `.gitignore`, chỉ commit `.env.example` với tên biến, không giá trị thật (Seatly đã cấu hình đúng trong `.gitignore`). Trên Vercel, khai báo từng biến theo môi trường Production/Preview/Development trong Project Settings → Environment Variables.
- Không để nhiều nguồn `.env` xung đột nhau (file `.env` bị lỡ commit, `.env.local` local, biến nền tảng). Khi đổi biến `NEXT_PUBLIC_*` phải **redeploy/build lại** để bundle mới nhận giá trị; đổi biến server cũng cần deploy lại để runtime mới chắc chắn nạp. Lỗi build kiểu “fetch sitemap từ `localhost:4000`” thường do `.env` cũ còn trong repo hoặc biến preview/production chưa đúng — xóa file `.env` khỏi source, kiểm tra scope biến trên nền tảng.

## 3. Cấu hình project trên Vercel

- Framework Preset tự nhận Next.js; kiểm tra **Root Directory** nếu là monorepo (với Seatly, web nằm trong `apps/web`, dùng chung `packages/shared` và cấu hình pnpm/Turborepo ở root). Cấu hình Install/Build Command phù hợp để pnpm cài workspace và build package chung trước (`pnpm install`, build shared hoặc `pnpm --filter @seatly/web build` theo cấu hình repo); không giả định `npm` mặc định nếu lockfile pnpm.
- Nếu chọn Root Directory là `apps/web`, cần bảo đảm Vercel vẫn nhận diện workspace root để cài `@seatly/shared`; kiểm tra bằng preview deployment trước khi merge.
- Biến môi trường build-time (API URL, app URL, khóa public OAuth nếu có) phải đúng cho từng môi trường. `NEXT_PUBLIC_APP_URL` dùng tạo link QR/canonical/redirect phải là domain HTTPS công khai, không phải `localhost`, khi chạy production.
- Nếu dùng Vercel CLI hoặc Git integration, nguyên tắc vẫn là một nguồn cấu hình biến môi trường trên nền tảng; không đưa file `.vercel`/secret vào repo.

## 4. Build-time rendering và kết nối backend

- Route static (`○`), `sitemap.ts`, `robots.ts`, `generateMetadata` có thể gọi API **trong lúc build**. Backend production/staging phải đang chạy, public HTTPS, không chặn IP build của Vercel/CORS nếu fetch từ server; URL `http://localhost:...` hoặc mạng nội bộ sẽ làm build chậm/fail hoặc “nướng” trang lỗi nếu có `try/catch` nuốt lỗi.
- Với monorepo, bước build web có thể cần chạy migration/seed backend riêng trước; migration API không tự chạy trong build Next.js.
- `next build` lưu fetch cache vào `.next/cache`; nếu nền tảng giữ cache giữa các lần build mà nội dung static đổi không cập nhật, cần xóa cache hoặc dùng chiến lược revalidate/tag phù hợp. Với Vercel, build mới thường có cache build được quản lý; đừng dựa vào `no-store` như mặc định mà xác định rõ route nào static/dynamic.
- Cảnh báo về Node API không hỗ trợ trong Edge Runtime chỉ quan trọng nếu middleware/route dùng Edge và thư viện Node; kiểm tra runtime của route/middleware. Next.js 15 mặc định route handler chạy Node.js; middleware mặc định Edge (Node middleware chỉ ổn định từ 15.5 tùy cấu hình).

## 5. Ảnh, cache CDN và bảo mật production

- `next.config.ts` → `images.remotePatterns` chỉ khai báo host production thực dùng; bỏ host dev (`localhost`, tunnel tạm) khỏi production; giới hạn `pathname` khi được. Vercel tự tối ưu ảnh; nếu self-host, cần cài `sharp` hoặc đảm bảo runtime có binary tương thích kiến trúc.
- Static assets có hash được cache dài hạn; HTML/ISR có thể nằm ở CDN. Response cần session (BFF `/api/*`, `/manage/*`, `/guest/*`) phải `private`/`no-store`, không để CDN cache chung cho nhiều người dùng.
- Trong production HTTPS, cookie auth phải `Secure`; `SameSite=Lax`; kiểm tra `Set-Cookie` thực trên domain (không bị mất do path/domain sai). BFF same-origin tránh CORS trình duyệt; nếu gọi API trực tiếp từ browser hoặc origin preview, cấu hình CORS/allowlist chính xác.
- Không trả header/debug/stack trace nội bộ ra production; log server ở nền tảng để điều tra 502/503/504.

## 6. OAuth, mạng và độ trễ

- Redirect URI của Google OAuth phải khớp **tuyệt đối** scheme/host/port/path với URL authorize; tách project/client dev và production nếu cần, vì `localhost`/preview khó xin publish consent screen. Mỗi môi trường dùng biến và redirect URI riêng.
- Kiến trúc BFF thêm một chặng: Browser (Việt Nam) → Vercel (vùng máy chủ) → API backend → Vercel → Browser; nếu API ở vùng xa hoặc dùng serverless cold start, độ trễ đăng nhập/tải trang tăng và dễ gặp gateway timeout. Cân nhắc chọn region Vercel gần người dùng/backend (nếu gói hỗ trợ), giữ backend ấm/ổn định, timeout hợp lý (Seatly auth 15s, refresh 20s) và trả lỗi 503/504 có thể thử lại thay vì treo (các timeout auth/refresh của Seatly trong khoảng 15–20 giây).
- Không chạy tác vụ dài (job nền, xử lý hàng đợi) trong Route Handler serverless; đẩy sang backend/worker. Webhook nhận tiền/thanh toán (Seatly SePay) thuộc API backend, không đặt ở Next.js web.
- Test bản deploy thật (không chỉ local): dùng thiết bị/mạng thực, kiểm tra timeout, upload ảnh dung lượng lớn, nhiều tab, refresh token.

## 7. Checklist trước và sau deploy

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, test liên quan và build web thành công; chạy `next start` local và smoke các luồng chính.
- [ ] Biến môi trường từng scope (Production/Preview/Development) có đủ, không có secret trong `NEXT_PUBLIC_*`; bundle client không chứa khóa bí mật.
- [ ] `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_APP_URL` trỏ HTTPS công khai đúng môi trường; backend reachable từ Vercel; không còn `localhost`.
- [ ] `images.remotePatterns` đúng host production; OAuth redirect URI và callback đăng nhập khớp domain.
- [ ] Sau deploy: xem HTML view-source (metadata/canonical/robots/sitemap nếu có), đăng nhập/refresh/logout, cookie `Secure`/`HttpOnly`, quyền theo role, upload, socket kết nối/reconnect, trang quản trị cũ không cache.
- [ ] Log server không có lỗi 500/502/503 lặp lại; có kế hoạch rollback về bản deploy trước nếu phát sinh lỗi nghiêm trọng.

## 8. Hiện trạng Seatly (Observed)

- `apps/web/.env.example` chỉ khai báo `NEXT_PUBLIC_API_URL` và `NEXT_PUBLIC_APP_URL`; `.gitignore` bỏ qua `.env`, `.env.*` (trừ example). `apps/web/src/config/environment.ts` validate bằng Zod; thiếu/sai URL sẽ fail sớm.
- `apps/web/next.config.ts` khai báo `transpilePackages: ['@seatly/shared']` và `images.remotePatterns` như liệt kê ở [style, asset và UI](./guide-nextjs-styling-assets-and-ui.md); production cần rà lại host UploadThing/QR.
- Web tách khỏi API NestJS; BFF same-origin giữ cookie `HttpOnly`/`Secure` production; các biến bí mật (DB, JWT secret, SePay, UploadThing token) nằm ở backend hoặc server runtime, không đặt trong biến `NEXT_PUBLIC_*`.

## 9. Liên quan

- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [SEO và metadata](./pattern-nextjs-seo-metadata.md)
- [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md)
- [Nâng cấp 14 → 15](./guide-nextjs-upgrade-14-to-15.md)
