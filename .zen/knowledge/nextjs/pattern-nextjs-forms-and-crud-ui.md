---
title: Form, dialog CRUD, upload và bảng dữ liệu trong Next.js
type: knowledge
status: active
updated: 2026-12-26
---

# Form, dialog CRUD, upload và bảng dữ liệu trong Next.js

> TL;DR: Form dùng `react-hook-form` + `zodResolver(schema)` + shadcn Form, `noValidate`, `handleSubmit(onValid, onInvalid)`; chặn submit lặp bằng `isPending`. Dialog thêm/sửa dùng một state mở/đóng, query detail `enabled: Boolean(id)`, `form.reset()` khi dữ liệu về, reset cả file/state preview khi đóng. `Select` phải controlled bằng `value={field.value}`. Upload ảnh gửi `FormData` qua BFF, chỉ lưu URL thật do server trả về. Bảng/filter/phân trang ưu tiên state URL; component dùng `useSearchParams` phải bọc `Suspense`.

## 1. Luồng form chuẩn

- Schema Zod nên khai báo ở nơi dùng chung với API (`packages/shared` hoặc `schemas/` của web) nếu cùng contract; form có thể mở rộng/refine riêng cho UI nhưng không nới lỏng validation phía server thay thế.
- `useForm({ resolver: zodResolver(schema), defaultValues })`; đặt `noValidate` trên `<form>` để trình duyệt không chặn bằng thông báo mặc định; `onSubmit={form.handleSubmit(onValid, onInvalid)}`.
- Nếu bấm submit mà không có request, kiểm tra callback `onInvalid`/field error trước khi nghi API. Lỗi `422` từ backend map vào field bằng `form.setError`; lỗi chung hiển thị toast/banner. Kiểm tra `isPending` để disable nút và hiển thị spinner.
- Nút submit nằm ngoài thẻ `<form>` (ví dụ ở `DialogFooter`) có thể nối bằng `<form id="item-form">` và `<Button type="submit" form="item-form">`; `id` phải duy nhất trên trang. Nút hủy đặt `type="reset"` nếu muốn kích hoạt `onReset`; nút trong form mặc định là `submit`.
- Trường file/ảnh và state ngoài RHF phải reset trong `onReset`/hàm đóng dialog vì `form.reset()` không tự xóa state React hay input file ẩn.
- Không dùng “URL giả” trong `onChange` để lách validate ảnh; giữ giá trị `undefined`/chuỗi hợp lệ và chỉ gán URL thật sau upload.

## 2. Dialog thêm/sửa và dữ liệu bất đồng bộ

- Một state điều khiển dialog (`editingId ?? undefined`, `deletingItem ?? null`); khi mở sửa, query chi tiết có `enabled: Boolean(id)` và không gọi khi dialog đóng.
- `defaultValues` chỉ có tác dụng lúc mount; dữ liệu API về muộn phải đổ vào form bằng `form.reset(mappedData)` trong `useEffect([data])`. Map `null` của backend sang `undefined` cho field optional (ví dụ `avatar: data.avatar ?? undefined`) để Zod `.url().optional()` không fail.
- Khi đóng dialog phải reset form, state file/preview, state phụ (bộ lọc, bước wizard). Nếu reset ngay trong `onOpenChange(false)` gây nhấp nháy nội dung cũ khi đóng, có thể reset trong `onCloseAutoFocus` của DialogContent hoặc sau khi transition xong.
- `Select`/`Checkbox` của shadcn/Radix: `defaultValue` chỉ đọc lần mount nên sau `form.reset`/edit lần hai sẽ hiển thị sai; dùng `value={field.value}` + `onValueChange={field.onChange}`. Nếu value không có item tương ứng, Select hiển thị trống — đảm bảo option đã render.
- Mở dialog thêm mới sau dialog sửa phải không dính state cũ (ảnh/role/bộ lọc); đặt key cho form hoặc reset có kiểm soát.

## 3. Upload ảnh và preview

- Preview ảnh: `const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])`; nhớ `URL.revokeObjectURL(url)` trong cleanup hoặc khi file/URL cũ bị thay. Fallback về URL server hiện tại khi chưa chọn file mới.
- Chỉ upload khi người dùng thực sự chọn file mới; gửi `FormData` key `file` tới BFF (`POST /api/uploads/images`), nhận URL thật từ response rồi mới gọi API tạo/cập nhật resource. Không gửi blob URL hay URL tạm vào DB.
- Validate kích thước và định dạng phía client để phản hồi nhanh; server/BFF vẫn phải kiểm tra thật. Lỗi upload giữ form mở để thử lại, không tạo resource dở dang.
- Khi reset form, xóa cả `file` state và `input.value` (dùng ref hoặc key remount input) vì gán `setFile(null)` không xóa tên file trong native input.
- Route Handler nhận `FormData` chỉ forward nguyên sang backend, không tự set `Content-Type`; xem [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md).

## 4. Bảng, lọc và phân trang

- Headless table (TanStack Table) + component UI: khai báo cột ngoài component; nếu cell cần callback mở dialog thì truyền qua Context Provider bọc bảng hoặc factory columns nhận handler. Provider phải bọc đúng bảng; quên Provider với default no-op khiến nút “không làm gì”.
- Phân trang chính nên đọc `?page=` từ URL (`useSearchParams`, bọc `Suspense`); `Link`/pagination link giữ được F5/back/share. Dialog phụ dùng state cục bộ và nút `onClick`, không đổi URL; component pagination dùng chung nên có prop `isLink`/`onClick` rõ ràng.
- Xóa dòng cuối ở trang cuối phải clamp page về trang hợp lệ (hoặc prev) tránh bảng trống dù còn dữ liệu.
- Filter tự viết phải ép kiểu hai vế (`String(row.original.id)`), trả `true` khi input rỗng; sort trên mảng trong cache phải copy trước (`[...rows].sort(...)`) để không mutate dữ liệu cache.
- Với bảng nhận refetch realtime, đặt `autoResetPageIndex: false` để không bị nhảy về trang 1 mỗi lần dữ liệu đổi.
- Trạng thái rỗng/đang tải/lỗi phải hiển thị rõ ràng; `isPending` cho skeleton lần đầu, không thay cả bảng bằng skeleton khi chỉ refetch nền (`isFetching`).

## 5. Mutation và đồng bộ

- Sau tạo/sửa/xóa: invalidate đúng prefix query; nếu mutation là một phần của state máy chủ và socket cũng phát sự kiện, thống nhất một nơi invalidation/refetch để tránh gọi 2 lần.
- Toast hiển thị thông điệp từ response nếu có; lỗi `401/403` do tầng HTTP xử lý phiên/quyền, không hiển thị như lỗi validate.
- Không bọc nhiều request độc lập bằng “transaction client” không tồn tại: nếu tạo resource cha rồi mới upload/tạo con, cần thiết kế backend idempotent/rollback hoặc gộp endpoint để tránh bản ghi rác khi bước sau lỗi.

## 6. Hiện trạng Seatly (Observed)

- Các màn hình quản trị (`app/manage/accounts`, `dishes`, `tables`, `orders`, `settings`) dùng form/dialog/bảng shadcn/ui, `react-hook-form` + Zod cho form, và TanStack Query trong `apps/web/src/queries/*`; schema API dùng chung ở `@seatly/shared`.
- Upload ảnh món/avatar đi qua `app/api/uploads/images/route.ts` → backend UploadThing; form gửi `PATCH /auth/me` hoặc API account kèm URL sau khi upload.
- Một số trang dùng `useSearchParams` cho bộ lọc/phân trang (`dashboard-view`, `orders-view`, `settings-view`, `payment-reviews-view`, `reconciliation-ledger`…). Hiện các trang này nằm sau server guard có đọc cookie nên route render động và build chưa đòi `Suspense`; quy tắc vẫn là: nếu component dùng `useSearchParams` có thể bị prerender (trang static hoặc cần build tĩnh), phải bọc `Suspense` để không gặp lỗi `missing-suspense-with-csr-bailout`.

## 7. Checklist

- [ ] `noValidate`, `handleSubmit`, `isPending` disable, lỗi server map field.
- [ ] Dialog reset sạch form/file/state khi đóng; query detail có `enabled`.
- [ ] `Select` dùng `value`; ảnh chỉ lưu URL server trả.
- [ ] `useSearchParams` nằm dưới `Suspense`; phân trang clamp khi xóa.
- [ ] Invalidate/refetch đúng phạm vi, không trùng với socket.

## 8. Liên quan

- [Client state và dữ liệu](./pattern-nextjs-client-state-and-data.md)
- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Realtime với Socket.IO](./pattern-nextjs-realtime-socketio.md)
- [UI, asset và style](./guide-nextjs-styling-assets-and-ui.md)
