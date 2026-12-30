---
title: Kiến trúc dữ liệu và state phía frontend Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Kiến trúc dữ liệu và state phía frontend Seatly

> TL;DR: Web giữ dữ liệu server trong TanStack Query và state UI ngay trong page/component, không có global store. Realtime chỉ báo hiệu để invalidate query; URL giữ bộ lọc, còn form dùng `react-hook-form` với schema từ `@seatly/shared`.

Hành vi dưới đây là **[Observed]** từ code và test hiện tại, trừ chỗ ghi **[Derived]** hoặc **[Unknown]**.

## 1. Ranh giới Server và Client ở App Router

```mermaid
flowchart LR
  L["Server layout / guard"] -->|profile, token| V["View client (*-view.tsx)"]
  V --> Q["TanStack Query"]
  V --> U["URL filters"]
  V --> S["Local state / hook page"]
  Q --> A["apis/* + http.ts"]
  A --> B["Next.js BFF /api/**"]
  B --> N["NestJS API"]
  R["Realtime event"] -.->|invalidateQueries| Q
  S -.->|confirm / submit| Q
```

- Root layout đặt metadata duy nhất và bọc `QueryProvider` → `ThemeProvider` → `Toaster` (`app/layout.tsx`).
- `(public)/(auth)`, `/t/[token]` và `/tables/[number]` là server component. Trang login đọc profile/cookie rồi redirect; trang QR truyền token xuống `GuestEntryFlow` client.
- `/guest/*` có layout client gọi `useGuestTabQuery` để hiện tên bàn/nhóm; các page chỉ render `*-view.tsx`.
- `/manage/*` có layout server `await requireStaffProfile()` rồi truyền profile vào `AuthProvider`. Mỗi page gọi lại `requireStaffProfile([roles])` và bọc `ManageContentLayout`.
- `requireStaffProfile` đọc access cookie qua `getCurrentProfile` (bọc `cache()`). Thiếu profile thì chuyển `/refresh-token` nếu có refresh cookie, ngược lại `/login`; sai role thì chuyển về trang chủ theo role. Middleware chỉ kiểm tra cookie thô; quyền cuối cùng do NestJS quyết định (xem [xác thực web app](./architecture-authentication.md)).
- `AuthProvider` chỉ giữ `profile`; token nằm trong HttpOnly cookie, không vào React state. Mỗi page `/guest/*` và `/manage/*` có `*-view.tsx` sở hữu `'use client'`; các page public/auth dùng client component riêng (`login-card`, `refresh-token-handler`, `guest-entry-flow`). Quy ước trong `apps/web/AGENTS.md` ưu tiên chỉ khai báo `'use client'` ở boundary, nhưng thực tế nhiều child `_components` vẫn giữ directive này.
- [Derived] Page/layout không gọi `fetchBackend`; chỉ code server gọi hàm này, gồm `lib/auth/server.ts`, các helper BFF (`lib/auth/backend-proxy.ts`, `lib/guest/backend.ts`) và route handlers `/api/**`. Dữ liệu nghiệp vụ động vì vậy là client query sau hydrate, còn profile nhân viên do server truyền xuống một lần. Không có React Server Actions, không dehydrate/hydrate Query, metadata chỉ đặt ở root layout.

## 2. Server state với TanStack Query

`QueryClient` được tạo một lần bằng `useState` trong `QueryProvider`.

| Khía cạnh | Hiện trạng |
| --- | --- |
| Mặc định query | `retry` dừng ngay với `HttpError` 401/403/422, còn lại tối đa 1 lần; `refetchOnWindowFocus: false`; không đặt `staleTime`/`gcTime` toàn cục |
| Mặc định mutation | `retry: false`; không có `onMutate`, không optimistic update/rollback |
| Query key | Gom theo domain, filter nằm trong key; các nhóm chính ở dưới |
| Mutation | `onSuccess` invalidate theo domain; mutation đơn/bếp/staff gọi helper invalidate chéo màn (kitchen queue, stats, staff orders, bill, QR, sessions, tables) |
| Xóa cache | Logout gọi `queryClient.clear()`; `AuthProvider` nghe `seatly:unauthorized` (phát từ `http.ts`) để clear cache, chuyển `/login` và `router.refresh()`; trang refresh-token clear cache sau khi refresh xong hoặc gặp 401/403 |

- Key guest gồm `['guest', 'tab']`, `['guest', 'menu']`, `['guest', 'payment-result']`, `['guest', 'orders']`, `['guest', 'service-requests']` và `['guest', 'table', token]`. Chỉ `table(token)` gắn token; các key còn lại dựa vào cookie phiên khách.
- Key vận hành gồm `['orders', 'list', filter]` (root `['orders']`), `['kitchen', 'queue']`, `['kitchen', 'stats']`, `['checkout', 'bill', tabId]`, `['payment-qr', ...]`, `['payment-reviews', ...]`, `['reconciliation', ...]`, `['reports', ...]`, `['tables']`, `['sessions']`, `['service-requests']` và `['cashier-shifts']`.
- Key quản trị gồm `['menu', 'categories']`, `['menu', 'items']`, `['accounts']`, `['settings', 'limits']`, `['settings', 'payment-account']`, `['audit-logs']` và `['auth', 'me']`.
- `staleTime` chỉ có ở `useMeQuery` (60 giây) và hai lần `fetchQuery` trong màn đơn hàng (`staleTime: 0`). Một số chỗ invalidate bằng mảng key inline.
- Query đặc biệt: `useInfiniteQuery` cho payment reviews và reconciliation ledger; `keepPreviousData` cho báo cáo/đối soát; polling 30 giây cho ca thu ngân hiện tại.
- Chỉ ba chỗ ghi thẳng cache bằng `setQueryData`, tất cả đều seed hoặc đồng bộ cache, không dùng optimistic update [Derived]:
  - Báo chuyển khoản VietQR cập nhật `qr`/`pendingTransfer` rồi vẫn invalidate.
  - Cập nhật profile sau `updateMe`.
  - Luồng vào bàn xóa cache `['guest']` và QR khách, seed `guest.tab` trước khi chuyển `/guest/menu`.
- Khi lỗi, view tự render skeleton/error từ `isLoading`/`isError`; mutation bắt lỗi, gọi `getApiErrorMessage` + `toast.error`. Luồng gửi món chỉ refetch menu/tab khi gặp 409/422; màn bếp và checkout refetch dữ liệu liên quan sau mọi lỗi mutation.
- Refresh lock và generation nằm ở module scope, không phải React state. Chi tiết cookie/refresh ở [xác thực web app](./architecture-authentication.md).

## 3. Local state, store và URL

| Lớp state | Nơi giữ | Trách nhiệm |
| --- | --- | --- |
| Server state | TanStack Query (`queries/`) | Cache dữ liệu từ BFF, refetch và invalidate |
| Phiên đăng nhập | `AuthProvider` + HttpOnly cookie | Profile cho UI; token do server giữ |
| State UI cục bộ | `useState`/`useRef` trong view, `_components`, hook page | Mở sheet, tìm kiếm, giỏ khách, idempotency key, bước checkout |
| Bộ lọc, tab, ngày | URL search params | Chia sẻ link, reload vẫn giữ ngữ cảnh |
| Store toàn cục | Không có | Không Zustand/Redux/Jotai, không `apps/web/src/store` |

- Không dùng `localStorage`/`sessionStorage`, không dùng `next-intl`. Copy tiếng Việt hardcode, `<html lang="vi">`. Lý do không dùng store nằm ở [quyết định về Zustand](../decisions/decision-zustand-store-2026-12-19.md).
- `AuthProvider` chỉ giữ `profile` (dùng cho menu theo role, settings, user nav) và effect nghe sự kiện unauthorized. Context khác gồm `ThemeProvider` (next-themes) và context nội bộ của shadcn form/toggle-group.
- State UI cục bộ nằm trong view/`_components`: ô tìm kiếm, mở/đóng giỏ, idempotency key, item đang chọn, dialog, bước checkout, số tiền nhận, ghi chú, sidebar.
- Giỏ khách `useGuestCart` chỉ là `useState` trong hook của page, không persist. Khi `orderingPaused` thì đóng sheet giỏ; giỏ được xóa sau khi gửi món thành công hoặc khi người dùng đặt lại. `idempotencyKey` giữ trong `useRef` để retry cùng payload không tạo đơn trùng.
- Bộ lọc, tab và ngày đẩy lên URL ở payment reviews, orders (chỉ view/status/ngày; ô tìm kiếm vẫn là state local), dashboard, settings, audit history và reconciliation ledger. Màn bếp đọc `status` từ `useSearchParams` và ghi URL bằng `window.history.replaceState` khi đổi filter.
- Hook dùng chung ở `src/hooks` (use-confirm, use-order-realtime, use-guest-session-outcome, use-session-tab-management, use-media-query); hook riêng page ở `<page>/hooks` (use-guest-cart, use-now). `useConfirm` trả cặp `[Dialog, confirm]`, không cần provider.
- [Derived] Hiện chưa cần shared state. Chỉ cân nhắc Context/sessionStorage/Zustand khi giỏ khách cần đi xuyên trang, checkout có draft nhiều bước hoặc cần hàng đợi thao tác offline.

## 4. Realtime sync và kết quả thanh toán của khách

`useOrderRealtime` nhận `mode` guest|staff|kitchen, xin token theo mode rồi mở Socket.IO. Callback được giữ qua ref; reconnect/backoff nằm trong `startOrderRealtimeConnection`. Chi tiết token, room và backoff ở [realtime sync](./architecture-realtime-sync.md).

| Thành phần | Vai trò |
| --- | --- |
| `useOrderRealtime` | Xin token theo mode, mở socket, chuyển tiếp event đã lọc kiểu |
| `onEvent` | Gọi `invalidateQueries` theo domain, không patch cache; áp dụng cho màn khách, bếp, đơn nhân viên, payment reviews, ca thu ngân, chỉnh sửa bàn |
| `onConnect` | Một số màn gọi `cancelQueries` rồi refetch; màn khác chỉ refetch/invalidate. Màn bếp khóa thao tác (`actionsLocked`) khi socket chưa connected, đang sync hoặc queue lỗi |
| `useGuestSessionOutcome` | Nghe event đóng tab/thanh toán, bật query payment-result; view dùng `paidResult` để tắt socket |

Case study `useGuestSessionOutcome`:

- Hook giữ state local `confirmedEvent` và `closedByTab`; bật query `useGuestPaymentResultQuery` khi tab báo lỗi đã đóng hoặc đã có event. `localResult` dựng từ payload event làm fallback trước khi query trả dữ liệu server.
- Hook chỉ nhận `payment.confirmed`, `bill_tab.closed`, `session.closed` khớp `tabId`/`sessionId`, set state và invalidate `guest.tab` + `guest.paymentResult`. Khi đã có `paidResult`, view render `GuestPaymentSuccess` và tắt socket (`enabled` có `!paidResult`).
- Reload sau khi đóng tab: tab query lỗi `isClosedGuestTab`, query payment-result lấy kết quả từ server; không lưu gì ở localStorage [Derived].

## 5. Form và upload

| Nhóm form | Cách làm hiện tại |
| --- | --- |
| Có schema | `react-hook-form` + `zodResolver`, schema từ `@seatly/shared`: đăng nhập, tạo món, sửa món |
| Không resolver | RHF không resolver, tự khai báo `rules`/`setError` (tạo bàn, tài khoản) hoặc state thủ công + `FormEvent` (checkout, profile, vào bàn, quản lý tab) |
| Lỗi server | Map vào `root.server` hoặc `formError`/toast; field của form RHF dùng bộ shadcn `Form`/`FormField`/`FormMessage`, form state thủ công dùng `Label`/`Input` trực tiếp |
| Upload ảnh | Component riêng (`DishImageUpload`, `AccountAvatarUpload`), validate client bằng `lib/utils/upload.ts`, gọi `uploadsApi.uploadImage` rồi trả URL cho field qua `onChange` |

Web không có schema Zod riêng; `schemas/auth.schema.ts` chỉ re-export type. Checkout gửi kèm `billVersion` để chặn xác nhận trên bill cũ (xem [checkout và quyết toán](./architecture-checkout-and-settlement.md)).

## 6. Ba luồng tiêu biểu

1. **Khách gọi món.** Menu và tab là query; giỏ nằm local. Submit `useCreateGuestOrderBatchMutation` invalidate `guestOrders`, `guest.tab` và QR khách. Thành công thì xóa giỏ, đóng sheet; lỗi 409/422 thì refetch menu và tab (xem [gọi món, bếp và phục vụ](./architecture-ordering-kitchen-service.md)).
2. **Bếp xử lý hàng đợi.** Query queue + stats; realtime invalidate cả hai. Mutation đơn/bulk invalidate chéo đơn nhân viên, bill, QR, sessions, tables; `actionsLocked` chặn thao tác khi socket chưa connected, đang sync hoặc queue lỗi.
3. **Checkout và duyệt thanh toán.** `CheckoutSessionPanel` query bill theo tab, form thủ công kiểm tra số tiền/ghi chú và gửi `billVersion`; `useConfirmPaymentMutation` invalidate chuỗi màn liên quan. `PaymentReviewsView` giữ tab, filter và review trên URL; realtime invalidate payment-reviews + reconciliation; resolve review invalidate gần như toàn bộ dữ liệu vận hành.

## 7. Quy ước, test và khoảng trống

- Quy ước trong `apps/web/AGENTS.md`: component dùng `function` declaration, props `<Name>Props`; `*-view.tsx` của page `/guest/*` và `/manage/*` sở hữu `'use client'`; child `_components` được tự chứa state/query/mutation; helper dùng chung ở `src/lib`/`lib/utils`; hook dùng chung ở `src/hooks`; shadcn CLI chỉ chạy read-only.
- Một số view/component còn dài và chứa nhiều logic (`guest-menu-view.tsx` 399 dòng, `orders-view.tsx` 1032 dòng, `checkout-session-panel.tsx` 770 dòng dưới `_components`), hơi lệch so với khuyến nghị "view ngắn gọn" [Derived].
- Lớp transport `lib/http.ts` gọi same-origin, `cache: 'no-store'`, `credentials: 'same-origin'`, refresh một lần sau 401 có header refresh và phát `seatly:unauthorized`; lỗi là `HttpError` trong `lib/http-error.ts` (xem [ranh giới web ↔ API](./architecture-web-api-boundary.md)).
- Test web hiện chạy `node --test tests/order-realtime-connection.test.mjs` với 10 test cho helper realtime: xin token (retry 503, không retry 401), vòng đời kết nối (reconnect sau disconnect, hủy retry, retry trigger, không mở socket trùng) và forward event (service request, payment/session close, QR, settlement/review). Repo còn `apps/api/src/app.controller.spec.ts` nhưng thuộc API.
- Các khoảng trống hiện tại gồm thiếu test cho query key/invalidation, mutation hook, `useGuestSessionOutcome`, validate form, `useGuestCart`, guard/hydrate phía server và E2E UI.
- [Unknown] Chưa rõ cấu hình cache theo tab/session và hành vi logout ở tab khác; code hiện chỉ clear cache ở tab đang chạy.

## 8. Nguồn đối chiếu

- Mã nguồn chính gồm `apps/web/src/app/layout.tsx`, `app/guest/layout.tsx`, `app/manage/layout.tsx`, `app/(public)/(auth)/login/page.tsx`, `lib/auth/guards.ts`, `lib/auth/server.ts`, `lib/auth/backend-proxy.ts`, `lib/guest/backend.ts`, `lib/auth/refresh-session.ts`, `middleware.ts`, `providers/query-provider.tsx`, `providers/auth-provider.tsx`, `queries/*.ts`, `hooks/use-order-realtime.ts`, `hooks/use-guest-session-outcome.ts`, `hooks/use-confirm.tsx`, `lib/http.ts` và các view/form được nêu.
- Test và cấu hình nằm ở `apps/web/package.json`, `apps/web/tests/order-realtime-connection.test.mjs`.
- Quy ước và tài liệu liên quan gồm `apps/web/AGENTS.md`, [mẫu client state và data](../nextjs/pattern-nextjs-client-state-and-data.md), [rendering và caching](../nextjs/concept-nextjs-rendering-and-caching.md).
