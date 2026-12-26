---
title: App Router, routing và Server/Client Components trong Next.js
type: knowledge
status: active
updated: 2026-12-26
---

# App Router, routing và Server/Client Components trong Next.js

> TL;DR: App Router ánh xạ thư mục dưới `app/` thành URL, mỗi segment có thể gắn layout, loading, error, not-found và page. Mọi component mặc định là Server Component; chỉ thêm `"use client"` ở lá tương tác cần hook, event hoặc browser API. Server trả HTML đầy đủ cùng RSC Payload; trình duyệt hiển thị HTML rồi hydration để gắn event. Giữ ranh giới client nhỏ, truyền prop serializable, không đọc `localStorage` khi render và không để util server lọt vào bundle client.

## 1. Cấu trúc thư mục và route conventions

Ánh xạ cơ bản (Next.js 14 và 15 giống nhau ở file conventions):

| File/folder trong `app/` | Vai trò                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `page.tsx`               | Tạo URL công khai; phải có `export default`; thiếu thì URL không tồn tại (404)         |
| `layout.tsx`             | Bọc subtree; root layout bắt buộc có `<html>`/`<body>`; layout lồng không khai báo lại |
| `loading.tsx`            | UI chờ khi segment/subtree đang tải; là một `Suspense` boundary ngầm                   |
| `error.tsx`              | Error boundary cho subtree; phải là Client Component (`"use client"`)                  |
| `not-found.tsx`          | UI cho `notFound()`/404 trong segment                                                  |
| `route.ts`               | Route Handler cho HTTP method (`GET`, `POST`, …); cùng cấp `page.tsx` sẽ lỗi           |
| `template.tsx`           | Như layout nhưng remount mỗi lần điều hướng                                            |
| `default.tsx`            | Fallback cho parallel slot; chỉ cần khi có slot `@`                                    |

Quy tắc đặt tên và tổ chức:

- **Dynamic segment** dùng `[id]`, `[slug]`; `params` truyền vào page/layout/route handler. Giá trị `params` luôn là `string` (kể cả id số), cần `Number(id)` khi dùng như số. Segment tĩnh (ví dụ `add`) được ưu tiên hơn dynamic cùng cấp.
- **Route group** `(auth)`, `(public)`, `(dashboard)` chỉ gom code/layout, không xuất hiện trong URL. Nhóm route chỉ là tổ chức code, **không phải cơ chế bảo mật**.
- **Private folder** bắt đầu bằng `_` (`_components`, `_lib`) không tạo route nhưng import được bình thường; đặt component riêng của route tại đây thay vì trong `components/` dùng chung.
- **Catch-all / optional catch-all** (`[...slug]`, `[[...slug]]`) hữu ích cho CMS/tài liệu; không cần cho route có ít segment cố định.
- Đặt `middleware.ts`/`proxy.ts` tại `src/` cùng cấp `app/`, không đặt trong `app/`.
- `public/` phục vụ file tĩnh tại gốc URL; alias `@/*` trỏ vào `src/*`. Không commit `.next/` và `node_modules/`.
- `app/api/.../route.ts` có thể nằm ngoài `[locale]` nếu dự án dùng i18n routing; đặt API route bên trong `[locale]` từng gây 404 ngoài ý muốn.

## 2. Hai môi trường: Server và Client

- **Server Component (mặc định)**: chạy trên server/Node, có thể `async` và `await` trực tiếp database/API nội bộ, giữ secret/API key/logic nhạy cảm, không gửi render logic vào JS bundle, tốt cho FCP/SEO.
- **Client Component (`"use client"`)**: cần khi dùng React hooks (`useState`, `useEffect`, `useRef`…), event handlers (`onClick`, `onSubmit`…) hoặc browser API (`window`, `document`, `localStorage`, `navigator`).
- **Client Component vẫn được server render thành HTML** ở lần tải đầu và ít nhất một lần ở client khi hydrate; `"use client"` không có nghĩa "chỉ render ở browser". Code trong Client Component vẫn có thể chạy lúc build/prerender trong môi trường không có `window`, nên phải kiểm tra `typeof window !== "undefined"` trước khi dùng browser API.
- **Network Boundary**: Server và Client là hai môi trường tách biệt. Client không đọc trực tiếp file/DB/secret; muốn lấy dữ liệu phải qua HTTP request hoặc nhận prop từ Server Component.
- **Serialize prop**: chỉ truyền dữ liệu serializable qua ranh giới client/server (object/array/primitive/Date/Map/Set an toàn, không truyền function/hàm render từ Server xuống Client trừ khi chính Client component nhận `children` từ Server).
- **Composition**: giữ `page.tsx` là Server Component; tách phần tương tác nhỏ nhất thành Client Component riêng (`ThemeToggle`, `LogoutButton`, form, nút mở dialog). Bọc provider trong Client Component ở root layout và truyền `children` từ Server để subtree vẫn là Server Component.
- **Server Component không dùng được** Context API của React kiểu client, `useState`, `toast()` phía client; nếu cần state/event phải tách client component. Ngược lại, Client Component không nên chứa logic bí mật hay truy vấn trực tiếp DB.

### Cạm bẫy thường gặp ở ranh giới

- Component cha không có `"use client"` nhưng import component dùng hook → lỗi `"You're importing a component that needs useState..."`. Sửa bằng cách thêm `"use client"` cho đúng component dùng hook, không bọc cả trang.
- `"use client"` lan xuống mọi module được import trong file; vì vậy đừng import một file `utils.ts` chứa cả hàm server-only và hàm client-only. Tách `lib/server-*.ts` và `lib/client-*.ts`; xem thêm [hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md).
- Hydration mismatch khi render dùng `localStorage`, `Date.now()`, `Math.random()` hoặc khác biệt server/client. Khởi tạo state trung tính rồi đọc trong `useEffect`, hoặc `dynamic(..., { ssr: false })` từ một Client Component nếu cần. Với `next-themes`, thêm `suppressHydrationWarning` trên `<html>`.
- Không đọc/ghi token trong `localStorage` chỉ để né `cookies()` khiến trang dynamic; đó là đánh đổi bảo mật và đồng bộ phiên, không phải mẹo tối ưu mặc định.

## 3. Vòng đời render và navigation

1. **Build**: Next.js biên dịch code và prerender các route có thể static thành HTML + RSC Payload + JS/CSS bundle.
2. **Initial request** (mở URL, F5): server render Server Components, kết hợp HTML của Client Components, trả HTML đầy đủ; trình duyệt hiển thị nội dung ngay, sau đó tải JS và **hydrate** để gắn event handler.
3. **Client-side navigation** (dùng `next/link` hoặc `router.push`): trình duyệt không tải lại toàn trang; Next.js gọi RSC Payload cho route mới, cập nhật DOM và giữ state của layout dùng chung.
4. **`router.refresh()`**: gọi lại server để render RSC mới và merge vào DOM, **không** reload JS/CSS và giữ client state; khác với F5 (reset toàn bộ). Dùng sau mutation khi dữ liệu server đã đổi nhưng client đang giữ snapshot cũ.
5. **SEO**: bot và request đầu tiên luôn nhận HTML đầy đủ; client-side navigation không làm mất nội dung đã prerender.

## 4. Navigation API

- `next/link` (`<Link href>`): render thẻ `<a>` thật trong HTML, hỗ trợ mở tab mới, hover xem URL, prefetch. Dùng cho điều hướng thông thường; nếu cần tắt prefetch có prop `prefetch={false}`.
- `useRouter()` từ `next/navigation` (**không phải** `next/router` của Pages Router): `push`, `replace`, `back`, `forward`, `refresh`. Chỉ dùng trong Client Component; event handler dùng `router.push`, không gọi `redirect()` của server trong event handler.
- `usePathname()`, `useSearchParams()`, `useParams()` từ `next/navigation`: chỉ dùng ở Client Component. Component gọi `useSearchParams()` phải nằm dưới `<Suspense>` nếu trang được prerender (xem [rendering và caching](./concept-nextjs-rendering-and-caching.md)).
- `redirect()` và `notFound()` từ `next/navigation`: dùng trong Server Component/route handler/Server Action; chúng hoạt động bằng cách throw một lỗi nội bộ nên **không được nuốt** trong `try/catch` chung. Nếu viết wrapper bắt lỗi API, phải rethrow lỗi có `digest` chứa `NEXT_REDIRECT`/`NEXT_NOT_FOUND`.
- `useRouter().refresh()` chỉ làm mới server data, không xóa TanStack Query cache; khi logout đổi user phải clear/invalidate cả query cache và điều hướng (xem [phiên đăng nhập](./pattern-nextjs-auth-session-refresh.md)).

## 5. Async request APIs (Next.js 15)

Từ Next.js 15 (Seatly đang dùng 15.5.29):

- `params` và `searchParams` trong page/layout/`generateMetadata` là **Promise**; phải `await params`/`await searchParams` hoặc dùng `use()` ở client.
- `cookies()`, `headers()`, `draftMode()` là async; trong Server Component/Route Handler phải `await cookies()`.
- Gọi các dynamic API này (hoặc `searchParams`) làm route chuyển sang dynamic rendering trừ khi có cache/static tối ưu được; chi tiết ở [rendering và caching](./concept-nextjs-rendering-and-caching.md).
- Codemod có thể sửa thiếu một trong hai vế (type `Promise` nhưng quên `await`, hoặc ngược lại); khi nâng cấp phải rà thủ công, xem [nâng cấp 14 → 15](./guide-nextjs-upgrade-14-to-15.md).

## 6. Liên quan và hiện trạng Seatly

- Seatly (`apps/web/src/app`) dùng route group `(public)/(auth)` cho `/login`, `/refresh-token`; trang public `/t/[token]`, `/tables/[number]`; `/guest/*` cho khách; `/manage/*` cho nhân viên; BFF đặt dưới `app/api/*`. Root layout mount các provider client (`QueryProvider`, `ThemeProvider`), font và TopLoader, còn các trang `manage/*` là Server Component gọi `requireStaffProfile()` trước khi render view client.
- Các route `/manage/*` không có `loading.tsx` riêng trừ `manage/loading.tsx`; khi thêm màn hình chậm nên bổ sung `loading.tsx`/`Suspense` theo từng vùng thay vì chặn toàn trang.
- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
- [Rendering và caching trong App Router](./concept-nextjs-rendering-and-caching.md)
- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Middleware và phân quyền](./pattern-nextjs-middleware-and-authorization.md)
- [Hiệu năng và bundle](./guide-nextjs-performance-and-bundle.md)
- [Màn hình và luồng trình diễn Seatly](../product/reference-frontend-pages.md)
