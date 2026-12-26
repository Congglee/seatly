---
title: Parallel routes, intercepting routes và modal có URL trong Next.js
type: knowledge
status: active
updated: 2026-12-26
---

# Parallel routes, intercepting routes và modal có URL trong Next.js

> TL;DR: Parallel route dùng folder `@slot` để render nhiều nhánh cùng lúc trong một layout; slot không tạo URL segment nhưng folder bên trong slot vẫn tạo URL thật. Mỗi slot (kể cả `children` ẩn) cần `default.tsx` để tránh 404 khi tải lại/enter URL. Intercepting route `(.)`, `(..)`, `(...)` chỉ chặn khi điều hướng client để render modal thay trang đích; F5/deep link vẫn vào trang đích thật. Kết hợp cả hai cho modal có URL chia sẻ được, nhưng cần hiểu `router.back()`, phạm vi chặn và lỗi build khi tái sử dụng layout có slot.

## 1. Parallel routes (`@slot`)

- Folder bắt đầu bằng `@`, ví dụ `@modal`, là **slot**; slot không tạo route segment nên `@modal/page.tsx` ứng với URL gốc của cấp chứa nó (`/`), không phải `/modal`.
- Layout nhận prop cùng tên slot bỏ `@` (`@modal` → `modal: React.ReactNode`) và render cạnh `children`. Slot chỉ active khi URL hiện tại khớp route của slot **và** slot được khai báo trong layout.
- Folder nằm trong slot vẫn tạo URL công khai: `@modal/setting/page.tsx` tạo route `/setting`. Nếu chỉ muốn nhóm component, đừng đặt trong slot hoặc dùng private folder `_components`.
- Khi slot không active, Next.js render `default.tsx` của slot; thứ tự tìm trong slot là `page.tsx` → `default.tsx` → 404. Vì vậy luôn tạo `default.tsx` (thường `return null`) ngay khi tạo slot.
- **`children` cũng là slot ẩn** có route riêng là `/`. Khi điều hướng vào một URL nằm trong slot khác (ví dụ `/setting`), F5 tại URL đó khiến `children` không active; thiếu `default.tsx` ở cấp layout sẽ làm nửa trang trên 404. Mỗi slot cần file `default.tsx` riêng; file của slot này không thay thế slot khác.
- Hành vi khác nhau giữa điều hướng client và tải lại toàn trang:
  - Click `Link` từ trang trước giữ nguyên nội dung slot đang render (vì slot đã active).
  - Enter/F5/mở URL trực tiếp phải xác định lại slot từ đầu → dùng `page.tsx` hoặc `default.tsx`; thiếu file có thể 404.
- Thêm/xóa/đổi tên folder slot hoặc cấu trúc route đôi khi không có hiệu lực ngay trong dev: tắt dev server, xóa `.next` rồi chạy lại trước khi debug logic.

## 2. Intercepting routes

| Cú pháp    | Ý nghĩa                | Ví dụ từ `app/`                               |
| ---------- | ---------------------- | --------------------------------------------- |
| `(.)`      | Match segment cùng cấp | `@modal/(.)items/[slug]` chặn `/items/[slug]` |
| `(..)`     | Lên một cấp            | `(..)items/[slug]`                            |
| `(..)(..)` | Lên hai cấp            |                                               |
| `(...)`    | Match từ root `app/`   |                                               |

- `@modal` và route group `()` không tạo segment nên `(.)` tính từ cấp segment thực; `@modal/(.)items/[slug]` chặn được `/items/[slug]` cùng cấp.
- Intercepting route **chỉ chạy khi điều hướng phía client** (`Link`, `router.push`). F5/mở URL trực tiếp/`redirect` server sẽ render trang đích thật.
- Nó chỉ thay đổi **cái gì được render** lúc điều hướng, không giữ **nội dung đang có** phía sau; muốn giữ danh sách phía sau modal phải kết hợp parallel route `@modal`.
- Phạm vi chặn: route chặn đặt ở cấp nào tác động các page cùng cấp và con của nó; nên đặt ở cấp cao nhất bao trùm các trang cần điều hướng tới, tránh đặt sâu trong nhánh con rồi tưởng toàn site bị chặn. Hành vi chi tiết có thể thay đổi theo phiên bản; kiểm tra lại khi nâng cấp.
- Đây **không phải** lớp bảo vệ dữ liệu/phân quyền: route đích vẫn phải tự guard; intercepting chỉ là cơ chế trình bày.

## 3. Modal có URL dùng chung

Kiến trúc mẫu cho chi tiết `/items/[slug]`:

```text
app/(public)/
  layout.tsx                    // nhận children và modal, render cả hai
  page.tsx                      // danh sách
  default.tsx                   // fallback cho children
  items/[slug]/
    page.tsx                    // trang chi tiết thật (khi F5/mở trực tiếp)
    item-detail.tsx             // nội dung dùng chung nhận data qua props
  @modal/
    default.tsx                 // fallback cho slot modal
    (.)items/[slug]/
      page.tsx                  // fetch data rồi bọc Modal + ItemDetail
      modal.tsx                 // Client Component bọc Dialog
```

- Tách nội dung chi tiết thành component nhận dữ liệu qua prop để trang thật và modal không lệch UI; `page.tsx` trong intercepting route fetch dữ liệu và render `Modal` + `ItemDetail`.
- `modal.tsx` là Client Component dùng `Dialog` của shadcn/Radix; bỏ `DialogTrigger` vì modal mở theo route. Dùng `useState(true)` (hoặc `open` ban đầu true) và khi `onOpenChange` nhận `false` thì gọi `router.back()`.
- Dialog vẫn phải có `DialogTitle`/`DialogDescription` cho accessibility; có thể đặt `DialogHeader className="hidden"` nhưng lưu ý `hidden` là `display:none` nên giữ `DialogTitle` trong DOM, hoặc dùng `sr-only` cho chắc; thêm `max-h-full overflow-auto` cho `DialogContent` để nội dung dài cuộn được.
- `router.back()` dựa vào lịch sử trình duyệt: nếu modal được mở bằng `router.replace` hoặc vào từ luồng khác, `back()` có thể rời trang thay vì về danh sách; khi cần chắc chắn, điều hướng về route danh sách (`router.push`). Đóng bằng `router.back()` làm component unmount ngay nên animation đóng dialog thường bị hụt; nếu cần animation phải trì hoãn điều hướng tới khi animation xong (thêm state + timer, cân nhắc chi phí).
- Phải test ba trạng thái: click từ danh sách (modal trên danh sách), F5 tại URL chi tiết (trang thật), đóng modal (URL quay lại như trước).

## 4. Layout có slot và lỗi build khi tái sử dụng

- Layout có slot kỳ vọng Next.js luôn truyền prop slot đó; nếu một route khác import/re-export layout này mà không có slot tương ứng, TypeScript chỉ báo lỗi khi `next build` (dev theo request vẫn chạy).
- Cách sửa trực tiếp: viết wrapper nhận `children` của route mới rồi gọi layout gốc với `modal={null}` và truyền `params` tường minh (nếu layout gốc cần `params`). Lưu ý locale/hiện dữ liệu bị hard-code nếu truyền tay.
- Cách bền hơn: tách phần khung dùng chung (header, footer, main, provider) thành component shell; layout có slot và layout không slot cùng dùng shell. Không dùng re-export layout có slot cho route không có slot.
- Lỗi type `useSearchParams` thiếu `Suspense` thường xuất hiện cùng lúc khi build layout mới; xử lý theo [rendering và caching](./concept-nextjs-rendering-and-caching.md).
- Server Component wrapper gọi API cần bắt lỗi cẩn thận: `redirect()`/`notFound()` hoạt động bằng cách ném lỗi nội bộ, nếu bọc chung `try/catch` phải rethrow lỗi có `digest` chứa `NEXT_REDIRECT`/`NEXT_NOT_FOUND`, còn lại mới trả fallback. Khi cả `generateMetadata` và page gọi cùng một hàm fetch, bọc hàm đó bằng `cache()` của React để tránh gọi hai lần.

## 5. Tương tác với i18n và phiên bản

- Với `next-intl` routing, route nằm dưới `[locale]`; modal/intercepting phải đặt đúng dưới cây đó và dùng navigation wrapper của next-intl. Bản next-intl 3.17.2 từng lỗi prefetch production làm intercepting rơi về trang chi tiết; bản 3.24.0 trong ghi chú đã xử lý, repo sau đó dùng `^3.25.1`. Khi gặp lỗi prefetch 500 ở production, kiểm tra version `next-intl` và thử `next build` + `next start` thay vì chỉ tin dev server.
- Next.js 15 khác Next.js 14 ở async `params` trong page/layout; khi viết modal nhận `params` phải `await params`. Kiểm tra thêm [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md) nếu nâng lên 16 vì parallel routes cần `default.js` và một số mặc định thay đổi.

## 6. Hiện trạng Seatly (Observed)

- `apps/web/src/app` hiện **chưa dùng** folder `@slot` hay intercepting route; các dialog hiện mở bằng state cục bộ, không có URL riêng. Cơ chế này là lựa chọn tham khảo khi cần modal chi tiết có URL chia sẻ được (ví dụ xem chi tiết món/đơn từ trang danh sách).
- Nếu thêm modal có URL cho vùng `/manage/*`, cần đảm bảo `default.tsx` cho mọi slot, giữ guard server trong layout/page và không để intercepting route vô tình bỏ qua kiểm tra quyền của trang đích.

## 7. Liên quan

- [App Router và Server/Client Components](./concept-nextjs-app-router-and-components.md)
- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
- [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md)
- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
