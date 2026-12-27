---
title: Client state, TanStack Query và Zustand trong App Router
type: knowledge
status: active
updated: 2026-12-27
---

# Client state, TanStack Query và Zustand trong App Router

> TL;DR: Phân loại state trước khi chọn công cụ: dữ liệu server để Server Component hoặc TanStack Query; state URL để `searchParams`; state form/cục bộ để React local state; state toàn cục phía client ít khi cần, có thể dùng Context (phạm vi nhỏ) hoặc Zustand (store ngoài cây React). Query key có cấu trúc tiền tố, mutation invalidate đúng nhánh, `isPending` cho skeleton ban đầu, `isFetching` cho làm mới nền; logout phải clear query cache. Không biến `localStorage` thành nguồn auth thứ hai.

## 1. Phân loại state và công cụ

| Loại state                              | Ví dụ                                           | Công cụ ưu tiên                                         |
| --------------------------------------- | ----------------------------------------------- | ------------------------------------------------------- |
| Dữ liệu server cần SEO / render ban đầu | menu công khai, metadata, profile cho guard     | Server Component + `fetch`/API backend                  |
| Dữ liệu server tương tác sau khi mount  | danh sách đơn, tồn kho, báo cáo, lọc/phân trang | TanStack Query                                          |
| State URL                               | trang hiện tại, từ khóa tìm kiếm, bộ lọc, tab   | `searchParams` (URL); `useSearchParams` bọc `Suspense`  |
| State form / cục bộ component           | input, dialog mở/đóng, bước wizard              | `useState`/`useReducer` + `react-hook-form`             |
| State phiên / UI toàn cục nhỏ           | profile hiển thị, theme, sidebar                | Server prop/Context; Zustand khi thực sự cần chia sẻ xa |
| State đồng bộ nhanh (realtime)          | số lượng, trạng thái đơn, thông báo             | Event socket → `invalidateQueries`/`refetch`            |

- Không đưa dữ liệu async (fetch, loading, error, cache) vào Zustand/Context tự viết; đó là việc của TanStack Query.
- Chỉ dùng Zustand khi state client toàn cục thực sự cần truy cập ngoài cây Provider hoặc nhiều vùng route; Context đủ cho phạm vi nhỏ và không thêm dependency. Seatly hiện **không** cài Zustand; dùng Context cho auth UI và TanStack Query cho dữ liệu.

## 2. TanStack Query trong App Router

### Provider và cấu hình

```tsx
'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error) => {
              /* bỏ 401/403/422; còn lại 1 lần */ return failureCount < 1
            },
            refetchOnWindowFocus: false,
          },
          mutations: { retry: false },
        },
      }),
  )

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
```

- Provider phải là Client Component, được bọc một lần trong root layout (Seatly: `apps/web/src/providers/query-provider.tsx`). Tạo `QueryClient` bằng `useState(() => new QueryClient(...))` để không chia sẻ cache giữa các render/request; không tạo trong module scope cho server.
- Seatly tắt `refetchOnWindowFocus`, skip retry với `401/403/422` (lỗi xác thực/quyền/validate không tự khỏi), retry tối đa 1 lần với lỗi khác; mutation không retry.
- Không đặt `refetchOnMount: false` toàn cục: quay lại trang sẽ thấy dữ liệu cũ dù cache đã stale; để mặc định và điều chỉnh theo từng query nếu cần.
- `staleTime` mặc định `0` (vừa fetch đã coi là cũ); `gcTime` mặc định 5 phút giữ cache sau khi unmount. Chỉ tăng `staleTime` cho dữ liệu chấp nhận được cũ trong khoảng đó.

### Query key, queryFn và trạng thái

- Key nên có cấu trúc tiền tố: `['orders', 'list', query]`, `['orders', 'detail', id]`, root `['orders']`. `invalidateQueries({ queryKey: ['orders'] })` làm mới cả list/detail; `exact: true` khi chỉ muốn một key chính xác.
- Mọi biến dùng trong `queryFn` phải nằm trong `queryKey`; `useQuery` nhận `queryFn: () => api.getList(query)`, không truyền thẳng hàm có tham số (`api.getList`) vì TanStack sẽ truyền `QueryFunctionContext` vào → URL `[object Object]`.
- `enabled: Boolean(id)` cho query detail trong dialog chỉ chạy khi có id; tránh gọi `/items/undefined`.
- `mutationFn` chỉ nhận một biến: gói `{ id, ...body }` rồi gọi API trong thân hàm; nhiều biến phải destructure.
- `isPending` cho trạng thái chưa có dữ liệu lần đầu (skeleton); `isFetching` cho làm mới nền (không thay bảng bằng skeleton mỗi lần refetch). Luôn fallback `data ?? []`/`?? 0` khi render.
- `onSuccess` trong `useQuery` đã bị bỏ ở v5; nếu cần side effect theo dữ liệu, dùng `useEffect` hoặc xử lý trong `queryFn` (nhớ `return` kết quả).
- React 19 không tự động memo hóa mọi giá trị như React Compiler bật; dùng `useMemo`/`useCallback` ở chỗ thật sự cần (dependency array, tính toán nặng), không bọc mọi hàm.

### Mutation, invalidation và đồng bộ nhiều nguồn

- Sau mutation thành công, invalidate các query bị ảnh hưởng (ví dụ tạo order → danh sách đơn của tab, chi tiết tab/bill, QR của tab; chuyển món → cả tab nguồn và tab đích); nếu socket đã đảm nhận refetch, tránh làm thêm `onSuccess: invalidateQueries` cho cùng key để không gọi API hai lần — chọn một nơi sở hữu việc đồng bộ.
- Nếu nhiều tab/role dùng chung máy, key nên phân biệt phạm vi người dùng/session hoặc clear cache khi đăng xuất/đăng nhập tài khoản khác.
- Logout/đổi tài khoản: `queryClient.clear()`; lỗi unauthorized terminal: clear rồi điều hướng login (xem [phiên đăng nhập](./pattern-nextjs-auth-session-refresh.md)).

## 3. Context và Zustand

- **React Context**: phù hợp state đơn giản, phạm vi vài component con hoặc profile từ Server layout. Provider nên là Client Component nhận `children` từ Server Component; tránh đưa cả object thay đổi mỗi render vào value làm re-render toàn subtree, hoặc tách context nhỏ theo field.
- **Zustand** (tài liệu tham khảo, Seatly chưa dùng): store tạo bằng `create<State>()((set) => ({ ...state, actions }))`, không cần Provider; component chọn đúng field bằng selector `useStore((s) => s.field)` để chỉ re-render khi field đổi. Actions nằm cùng store có tham chiếu ổn định.
- `set(obj)` của Zustand merge nông với state hiện tại; state lồng phải spread từng cấp hoặc dùng middleware `immer` (tăng bundle size). Dùng `set((state) => ...)` khi giá trị mới phụ thuộc state cũ.
- **Hydration**: không khởi tạo state từ `localStorage` ngay trong render; server không có `localStorage` sẽ lệch HTML client. Nếu dùng `persist`, cần cơ chế chờ hydrate (`hasHydrated`) hoặc render trung tính trước khi áp state; không đặt middleware persist lên token phiên khi đã có cookie `HttpOnly`.
- Chuyển Context → Zustand: giữ default state/action, thay từng `useAppContext().field` bằng selector; gộp cờ dẫn xuất (`isAuth = Boolean(role)`), rà cả dependency array của `useEffect` vì action ổn định còn object store thì không.
- State auth phải có một nguồn: `profile`/`role` từ server hoặc store; `role == null` là chưa đăng nhập, các cờ khác suy ra; không lưu token song song ở `localStorage`.

## 4. State URL và `Suspense`

- Phân trang/lọc/tìm kiếm nên đưa lên URL để chia sẻ, F5, back/forward hoạt động. Đọc `useSearchParams()` trong Client Component; bọc `Suspense` theo [rendering và caching](./concept-nextjs-rendering-and-caching.md).
- Phân trang trong dialog dùng state cục bộ (không đổi URL nếu không cần) với nút bấm; phân trang chính dùng `Link`/URL. Không trộn hai cách trong cùng một component mà không có prop rõ ràng.
- Dùng `usePathname`/`useRouter` từ đúng wrapper (`next/navigation`, hoặc wrapper i18n nếu có) cho mục đích điều hướng; đọc `searchParams` xong cập nhật bằng `router.replace` để không tạo lịch sử rác.

## 5. Hiện trạng Seatly (Observed)

- `apps/web/src/providers/query-provider.tsx` tạo `QueryClient` trong state, cấu hình retry như mục 2; `apps/web/src/providers/auth-provider.tsx` cung cấp `profile` từ Server layout, lắng nghe `seatly:unauthorized` để `clear` cache và điều hướng `/login`.
- `apps/web/src/queries/*` tổ chức query key theo tài nguyên (`orders`, `guest`/tab, `checkout`, `paymentQr`…), mutation gọi `invalidateQueries` theo root key (với multi-tab cần làm mới cả tab nguồn/đích và dữ liệu bàn liên quan); socket realtime gọi invalidate/refetch để đồng bộ sự kiện.
- Client state chủ yếu nằm trong URL (`useSearchParams` cho filter/page ở các trang `manage/*`) và state component; chưa có Zustand/Redux.

## 6. Liên quan

- [Auth session và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [Form và CRUD UI](./pattern-nextjs-forms-and-crud-ui.md)
- [Realtime với Socket.IO](./pattern-nextjs-realtime-socketio.md)
- [Rendering và caching](./concept-nextjs-rendering-and-caching.md)
- [Màn hình và luồng trình diễn Seatly](../product/reference-frontend-pages.md)
