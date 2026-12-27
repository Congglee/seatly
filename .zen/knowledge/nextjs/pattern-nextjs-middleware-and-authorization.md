---
title: Middleware, guard và phân quyền trong Next.js App Router
type: knowledge
status: active
updated: 2026-12-26
---

# Middleware, guard và phân quyền trong Next.js App Router

> TL;DR: Middleware chạy trước khi render/route handler để redirect, rewrite hoặc chỉnh header, nhưng chỉ nên làm kiểm tra thô (cookie có tồn tại, thiếu access thì đưa qua trang refresh). Nó không phải lớp phân quyền: cookie có thể bị giả, không đọc được `localStorage`, không nên truy vấn DB và có thể bị Router Cache làm cho không chạy khi điều hướng client. Phân quyền thật nằm ở backend (token/role/tenant), còn server guard trong layout/page chỉ là lớp điều hướng bảo vệ UX.

## 1. Vai trò của `middleware.ts`

- Đặt tại `src/middleware.ts` (cùng cấp `app/`), export function `middleware(request: NextRequest)`; chỉ path khớp `config.matcher` mới chạy.
- Chạy trước khi request đi tới page/Route Handler/asset; đọc được cookie, header, URL; trả `NextResponse.next()`, `NextResponse.redirect(...)`, `NextResponse.rewrite(...)` hoặc set header/cookie trên response.
- Mặc định Edge Runtime (Next.js 14 và đầu 15); Node.js middleware ổn định từ 15.5; Next.js 16 chuyển sang `proxy.ts`/Node runtime và deprecated `middleware.ts` cho Edge. Khi ở Seatly `next@15.5.29`, `middleware.ts` vẫn là chuẩn; xem [runtime-nextjs-15-16.md](runtime-nextjs-15-16.md) trước khi nâng 16.
- Không truy cập được `localStorage`; không nên phụ thuộc thư viện chỉ chạy Node (DB client, fs, crypto native, `socket.io-client` có `eval`…) vì có thể làm build Edge lỗi `Dynamic Code Evaluation ... not allowed in Edge Runtime`.
- Không import một file util đa dụng kéo theo thư viện browser/server không cần thiết vào middleware; tách hàm decode JWT thuần hoặc không decode gì ở middleware (tốt hơn).

## 2. `matcher` và phạm vi

```ts
export const config = {
  matcher: ['/', '/manage', '/manage/:path*'],
}
```

- `matcher` phải là mảng literal tĩnh, không dùng biến runtime/spread phức tạp.
- `'/manage/:path*'` khớp `/manage` và mọi path con; kiểm tra kỹ `startsWith` để tránh `/manage-other` bị chặn nhầm.
- Route động như `/items/[id]/edit` cần điều kiện số bằng RegExp (`/^\/items\/\d+\/edit$/`) hoặc xử lý trong code middleware, vì matcher dạng chuỗi không phân biệt kiểu segment.
- Route Handler API, file tĩnh, ảnh không đi qua middleware trừ khi được đưa vào matcher. Auth cho API vẫn phải kiểm tra trong từng route handler/backend.
- Dự án có i18n routing phải thêm tiền tố locale vào matcher và path list (`'/vi/...'`); bỏ sót khiến redirect sai/404. Xem [i18n với next-intl](./pattern-nextjs-i18n-next-intl.md).

## 3. Luồng redirect an toàn

```ts
const redirectTo = (request: NextRequest, pathname: string) => {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  // giữ query nếu cần, hoặc url.search = '' khi chuyển sang /login
  return NextResponse.redirect(url)
}
```

- Dùng `new URL('/login', request.url)` hoặc `request.nextUrl.clone()`; không redirect về chính path đang chặn để tránh vòng lặp.
- Giữ `redirect` path an toàn qua query (`?redirect=/manage/...`) nhưng phải validate khi quay lại (chỉ cho path nội bộ bắt đầu bằng `/`, từ chối `//evil.com`, `\` hoặc URL tuyệt đối khác origin).
- Khi phiên hết hẳn, xóa cookie **trên response** trước khi redirect về `/login`; nếu chỉ `router.push('/login')` mà cookie còn sống, middleware thấy cookie vẫn “đăng nhập” và đẩy ngược về trang chủ → vòng lặp.
- Trong middleware dùng `NextResponse.redirect`; `redirect()` của `next/navigation` dành cho Server Component/Route Handler/Server Action. Không gọi `redirect()` từ event handler client.
- Không tự gọi backend refresh token trong middleware cho mọi request thiếu access: tăng latency và dễ tạo nhiều refresh đồng thời. Hướng đơn giản là redirect sang trang trung gian `/refresh-token` hoặc để client singleflight xử lý khi BFF báo 401.

## 4. Các lớp phân quyền

| Lớp                          | Việc được làm                                                        | Không được thay thế                                      |
| ---------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| Middleware                   | Kiểm tra có cookie, redirect thô, chặn path theo tiền tố             | Không xác thực chữ ký, không phân quyền theo role/tenant |
| Server guard ở layout/page   | Gọi `getCurrentProfile()`, redirect nếu chưa đăng nhập hoặc sai role | Không thay backend enforcement                           |
| Client menu/button theo role | Ẩn/hiện UI cho dễ dùng                                               | Không phải bảo mật; backend vẫn chặn                     |
| Backend API guard            | Verify token, membership, role, tenant, ownership trên từng request  | Lớp cuối cùng và là nguồn sự thật                        |
| Route Handler BFF            | Forward token, không tự nới quyền, trả đúng 401/403                  | Không được dựa vào role do client gửi                    |

### RBAC, PBAC và trạng thái token

- **RBAC** (role-based) gán quyền theo vai trò (`OWNER`, `EMPLOYEE`, `KITCHEN`, `GUEST`); đơn giản, dễ quản lý, nhưng mọi tài khoản cùng role có cùng quyền. **Permission-based/PBAC** gán quyền lẻ theo tài khoản: linh hoạt nhưng nổ tổ hợp; thực tế thường kết hợp role + một số quyền đặc biệt.
- **Stateful auth**: lưu session/refresh token ở server (DB/Redis), thu hồi và đổi role tức thì nhưng mỗi request phải tra cứu. **Stateless auth**: JWT tự chứa, verify chữ ký là xong, scale ngang dễ nhưng khó thu hồi trước hạn. Mô hình phổ biến: access token JWT ngắn hạn + refresh token lưu DB, xoay vòng single-use; nâng quyền/thu hồi có hiệu lực thực tế khi access token hết hạn hoặc khi refresh.
- JWT chỉ được **ký**, không mã hóa: không đặt dữ liệu nhạy cảm trong payload; backend phải verify chữ ký, không tin `decode` phía client. Middleware nếu chỉ `jwt.decode` để lấy role thì role đó chưa được xác thực và có thể lệch với access token/DB.
- Socket.IO có thể đẩy sự kiện “role thay đổi” hoặc “bị khóa” để client refresh token/logout ngay, nhưng người dùng offline hoặc gọi API trực tiếp vẫn phải bị chặn bởi access token ngắn hạn và backend checks. Xem [realtime Socket.IO](./pattern-nextjs-realtime-socketio.md).

## 5. Router Cache và bẫy vận hành

- **Next.js 14**: Client Router Cache giữ page segment động ~30 giây, static lâu hơn. Nếu điều hướng client tới route đã cache, request không gửi lên server → middleware không chạy. Đừng kết luận “middleware hỏng” khi không thấy log; thử hard reload hoặc mở tab mới để bỏ Router Cache.
- Test luồng hết hạn với token sống ngắn hơn cửa sổ cache sẽ cho kết quả giả (pass không đúng). **Next.js 15** giảm mặc định này (page segment `staleTime` 0, vẫn cache layout/loading), nhưng vẫn phải test bằng reload/tab mới khi nghi middleware chưa chạy.
- Trạng thái menu/nav dựa vào `localStorage` đọc lúc khởi động dễ lệch sau login/logout; dùng một nguồn state (profile từ server hoặc store) và cập nhật trước khi điều hướng. Không tắt `reactStrictMode` để che lỗi double-effect; sửa cleanup/idempotency.
- Hydration mismatch ở menu auth: Server không biết trạng thái client; ưu tiên profile truyền từ Server Component xuống hoặc khởi tạo state trung tính rồi cập nhật trong `useEffect`.

## 6. Hiện trạng Seatly (Observed)

- `apps/web/src/middleware.ts` chỉ chạy trên `/`, `/manage`, `/manage/:path*`; không decode token, chỉ kiểm tra cookie:
  - `/manage*` không có refresh token → `/login?redirect=<pathname>`; có refresh nhưng thiếu access → `/refresh-token?redirect=<pathname>`; có đủ → `NextResponse.next()`.
  - `/` có refresh mà thiếu access → `/refresh-token?redirect=/`.
- `apps/web/src/lib/auth/guards.ts` + `app/manage/layout.tsx` gọi `requireStaffProfile()` (gọi backend `/auth/me` qua `fetchBackend` server-only, bọc `cache()` của React theo request); thiếu profile thì chuyển `/refresh-token` nếu còn refresh cookie, ngược lại `/login`; sai role thì chuyển về trang chủ theo role (`getRoleHomePath`). Từng trang `/manage/*` truyền danh sách role cho phép (ví dụ `OWNER`, `OWNER + EMPLOYEE`, `OWNER + KITCHEN`).
- Browser không giữ token: `AuthProvider` chỉ nhận `profile` từ layout; menu và nút lọc theo `profile.role`. Backend NestJS vẫn là lớp kiểm tra quyền/tenant cuối cùng; trang BFF chỉ forward access cookie.
- Guest tab dùng cookie `HttpOnly` riêng `guestTabId` + `guestTabToken`; quyền vào tab được xác thực ở BFF/backend, token chứa `sessionId` + `tabId`, không dựa vào token trên URL quét QR sau khi đã đổi sang tab.
- Chi tiết luồng refresh, khóa giữa các tab và guard nằm ở [phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md) và [architecture-authentication.md](../architecture/architecture-authentication.md).

## 7. Checklist

- [ ] Middleware chỉ làm điều hướng thô; không chứa business logic/secret/DB query.
- [ ] `matcher` phủ đúng path, không chặn nhầm prefix; path i18n có locale.
- [ ] Redirect không lặp; cookie hết hạn bị xóa trước khi về `/login`; `redirect` path được whitelist nội bộ.
- [ ] Có server guard + backend guard độc lập; UI theo role chỉ là tiện ích.
- [ ] Không import thư viện browser/eval vào middleware; build thử cả Edge/Node runtime nếu có đổi.
- [ ] Test bỏ qua Router Cache bằng hard reload/tab mới khi kiểm tra middleware.

## 8. Liên quan

- [Route Handlers và BFF](./pattern-nextjs-route-handlers-and-bff.md)
- [Phiên đăng nhập và refresh token](./pattern-nextjs-auth-session-refresh.md)
- [Realtime với Socket.IO](./pattern-nextjs-realtime-socketio.md)
- [Bảo mật, xác thực và phiên trong Seatly](../architecture/architecture-authentication.md)
- [Next.js 15 so với Next.js 14, trong bối cảnh Next.js 16](runtime-nextjs-15-16.md)
