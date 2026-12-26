---
title: Rendering và caching trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-26
---

# Rendering và caching trong Next.js App Router

> TL;DR: Static rendering tạo HTML lúc build; dynamic rendering tạo HTML theo từng request khi route dùng dynamic API (`cookies()`, `headers()`, `searchParams`, `no-store`). Next.js có bốn lớp cache: Request Memoization, Data Cache, Full Route Cache và Client Router Cache. Next.js 14 mặc định cache `fetch` (`force-cache`), còn Next.js 15 đảo mặc định sang không cache. Dùng tag + `revalidateTag` cho ISR thay vì rải `no-store`; nhớ rằng `.next/cache` được tái sử dụng giữa các lần build và `useSearchParams` bắt buộc nằm dưới `Suspense` khi prerender.

## 1. Static, dynamic và ISR

| Tiêu chí         | Static rendering                            | Dynamic rendering                       | ISR (Incremental Static Regeneration)              |
| ---------------- | ------------------------------------------- | --------------------------------------- | -------------------------------------------------- |
| Thời điểm render | Lúc `next build`                            | Mỗi request                             | Static lúc build, tái tạo khi hết hạn hoặc có tag  |
| Tốc độ / cache   | Nhanh, tái sử dụng HTML/RSC cho nhiều người | Chậm hơn, HTML theo từng người/request  | Gần static, cập nhật từng phần                     |
| Ký hiệu build    | `○` (Static)                                | `ƒ` (Dynamic)                           | `○` kèm cấu hình revalidate/tag                    |
| Phù hợp          | Nội dung ít đổi, trang public cần SEO       | Dữ liệu theo phiên/người dùng, realtime | Danh sách/sản phẩm công khai thay đổi theo sự kiện |

Các nguyên nhân chuyển route sang dynamic:

- Dùng dynamic function ở bất kỳ đâu trong cây render, kể cả **root layout**: `cookies()`, `headers()`, `draftMode()`, hoặc đọc `searchParams` của page.
- `fetch` có `cache: 'no-store'` hoặc `export const dynamic = 'force-dynamic'`, `export const revalidate = 0`.
- Dùng `fetch` không cache ở Next.js 15 (mặc định mới). `fetch` có `cache: 'force-cache'` hoặc `next: { revalidate: N }` mới được cache.
- **`params` của dynamic route không phải dynamic function**: `/items/[id]` vẫn có thể static nếu dùng `generateStaticParams` hoặc được prerender theo nhu cầu. Chỉ `searchParams` mới luôn gắn với request.
- Dùng `cookies()` vài chỗ làm cả nhánh route dynamic; nếu chỉ phần nhỏ cần auth, tách thành Client Component hoặc trì hoãn bằng `Suspense`, đừng đọc cookie ở root layout nếu không cần.

## 2. Bốn lớp cache

| Lớp                 | Ở đâu                       | Phạm vi                                 | Cách kiểm soát                                                                                     |
| ------------------- | --------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Request Memoization | React trên server           | Một request render                      | Tự động dedupe cùng URL/options; `cache()` của React dùng để dedupe hàm fetch tự viết              |
| Data Cache          | Next.js server (persistent) | Giữa các request, có thể giữa các build | `fetch(..., { next: { tags, revalidate } })`, `cache: 'force-cache'`/`'no-store'`, `revalidateTag` |
| Full Route Cache    | Next.js server              | HTML + RSC Payload của route static     | Static/dynamic rendering, revalidate/tag, rebuild                                                  |
| Client Router Cache | RAM trình duyệt             | Khi điều hướng client giữa các route    | `router.refresh()`, thay đổi cache option, tránh phụ thuộc dữ liệu cũ sau mutation                 |

Ghi chú phiên bản:

- **Next.js 14**: `fetch` mặc định `force-cache`; Route Handler `GET` mặc định bị cache; Client Router Cache giữ page segment dynamic khoảng 30 giây, static lâu hơn.
- **Next.js 15**: `fetch` mặc định `no-store`; Route Handler `GET` không cache trừ khi `dynamic = 'force-static'` (hoặc cấu hình tương ứng); Client Router Cache không còn giữ page segment (staleTime 0) nhưng vẫn giữ layout/loading và phục hồi khi back/forward. Chi tiết đối chiếu ở [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md).

## 3. Data Cache, tag và ISR

Gắn tag khi fetch để chủ động làm mới dữ liệu mà vẫn giữ route static:

```ts
// Server-side fetch trong app/api client hoặc Server Component
const res = await fetch(`${API_URL}/items`, {
  next: { tags: ['items'] },
})
// Hoặc kết hợp thời gian (giây):
// next: { revalidate: 60, tags: ['items'] }
```

- **Theo thời gian**: `next: { revalidate: N }` tính bằng giây; sau mốc đó request tiếp theo có thể vẫn nhận bản cũ trước khi bản mới được dựng nền.
- **Theo yêu cầu**: `revalidateTag('items')` đánh dấu dữ liệu gắn tag là cũ. `revalidatePath('/items')` làm mới theo đường dẫn; dùng khi cần theo path thay vì tag.
- `revalidateTag`/`revalidatePath` chỉ chạy trong Server Action hoặc Route Handler, không gọi trong lúc render component. Chúng có hiệu lực ngay sau request kế tiếp; **không** xây lại toàn bộ HTML ngay lập tức. Request đầu tiên sau khi tag bị đánh dấu sẽ kích hoạt render lại rồi phục vụ bản mới cho các request sau.
- Tag nên đặt theo tài nguyên (`items`, `categories`, `item-42`), thống nhất giữa nơi fetch và nơi gọi revalidate. Với mutation tạo/sửa/xóa, gọi revalidate **sau khi** API ghi thành công; nếu có nhiều nguồn dữ liệu, gắn tag riêng để tránh làm mới cả site.
- **Không mở route handler `revalidate` không xác thực**: route handler không tự động chặn người lạ. Phải kiểm tra secret/session trước khi gọi revalidate, validate `tag` có giá trị và trả `400` nếu thiếu; không dùng `tag!` chỉ để tắt cảnh báo TypeScript.
- Khi gọi một Route Handler nội bộ `/api/revalidate` từ **client**, dùng URL tương đối (`fetch('/api/...')`); nếu gọi từ server phải dùng URL tuyệt đối (không có origin tự resolve).

## 4. Build cache và slug dữ liệu cũ

- `next build` lưu kết quả fetch của route static trong `.next/cache` và có thể tái sử dụng giữa các lần build. Vì vậy sửa dữ liệu API rồi build lại có thể vẫn ra HTML cũ dù code đã đổi; build "nhanh bất thường" là dấu hiệu nghi ngờ.
- Route static gọi API ngay lúc build: backend phải chạy và reachable trước khi build. Nếu `try/catch` nuốt lỗi, build vẫn pass nhưng HTML tĩnh có thể "nướng" luôn UI lỗi vào sản phẩm.
- Xử lý: xóa `.next/cache` trước lần build cần dữ liệu mới; xóa cả `.next` khi cần sạch hoàn toàn (chậm hơn). Khi dùng CI/CD có cache `.next`, cần đảm bảo cache không giữ dữ liệu static quá cũ hoặc thêm bước revalidate sau deploy.
- Cách kiểm tra: ký hiệu `○`/`ƒ` trong output build; tìm file HTML trong `.next/server/app` và xem nội dung có chứa dữ liệu mới hay không; xem tab Network để phân biệt request XHR với HTML server render.

## 5. `useSearchParams`, `Suspense` và streaming

- Trong Next.js 14/15, component gọi `useSearchParams()` phải được bọc trong `<Suspense>` ở phía trên khi route được prerender, nếu không build báo lỗi `useSearchParams() should be wrapped in a suspense boundary`. Lỗi chỉ lộ ở `next build`, dev thường không báo.
- Bọc đúng component dùng hook thay vì bọc mù cả trang; `fallback` là tùy chọn. Cách khác là tách phần đọc `useSearchParams` thành component riêng và bọc `Suspense` tại nơi dùng.
- `Suspense` + `loading.tsx` là công cụ streaming: server trả phần khung ngay, phần chậm stream sau. Không lạm dụng `Suspense` bao toàn trang làm mất khả năng prerender nội dung; kiểm tra HTML view-source có nội dung thật, không chỉ tin ký hiệu static trên terminal (có thể cả subtree bị CSR bailout và HTML rỗng).

## 6. Cạm bẫy và quyết định thực dụng

- Không dùng `cache: 'no-store'` như "fix nhanh" cho dữ liệu cũ: nó chuyển route static sang dynamic, mất lợi ích HTML tĩnh. Với danh sách công khai, giữ static + tag/revalidate lành mạnh hơn.
- Với trang phụ thuộc phiên (cookie), dynamic là bình thường và cần thiết; không cố ép static bằng cách chuyển token sang `localStorage`.
- Khi mutation dùng cả TanStack Query invalidation và `revalidateTag`, xác định rõ trang nào do phía nào quản lý để tránh làm mới thừa hoặc quên làm mới.
- Dữ liệu hiển thị trong Server Component là snapshot tại thời điểm render; sau khi user thao tác client thành công, gọi `router.refresh()` nếu muốn render lại server, hoặc để query client quản lý.

## 7. Hiện trạng Seatly (Observed)

- `apps/web/src/lib/auth/server.ts` dùng `fetchBackend` với `cache: 'no-store'` để mọi request auth trả dữ liệu hiện tại; helper nhận `timeoutMs` tùy chọn và gắn `AbortSignal.timeout` khi có (ví dụ refresh/logout auth dùng 15 giây). `getCurrentProfile` bọc `cache()` của React để dedupe trong cùng request render.
- `apps/web/src/lib/http.ts` phía browser gọi same-origin BFF với `cache: 'no-store'`, `credentials: 'same-origin'`.
- Các trang `/manage/*` và `/guest/*` phụ thuộc cookie/session nên render theo request; root layout chỉ khai báo metadata tĩnh và không đọc cookie. Repo hiện chưa dùng `revalidateTag`/ISR vì chưa có trang công khai nhiều độc giả; nếu bổ sung trang menu/QR công khai, cân nhắc static + tag thay vì `no-store` mặc định.
- TanStack Query là lớp cache dữ liệu phía client cho các màn hình quản trị; Server Component vẫn là nguồn cho profile/guard. Xem [client state và dữ liệu](./pattern-nextjs-client-state-and-data.md).

## 8. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md)
- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
