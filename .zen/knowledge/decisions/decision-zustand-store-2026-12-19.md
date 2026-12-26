---
title: Quyết định về việc tích hợp Zustand store
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Quyết định: Chưa tích hợp Zustand store vào web app

> TL;DR: Chưa thêm Zustand ở giai đoạn hiện tại. TanStack Query + BFF đang quản lý server state, state UI nằm local theo page/component; chỉ cân nhắc Zustand khi xuất hiện state client dùng chung nhiều route thực sự.

## Bối cảnh

- `apps/web/src/store` trước khi được xóa ngày 2026-12-20 chỉ có bốn thư mục placeholder `accounts/`, `dishes/`, `orders/`, `tables/` với file `.gitkeep`; chưa từng có store hay mock data nào được triển khai tại đó. Các file mock UI/placeholder cũ (gồm `apps/web/src/constants/mock-data.ts`) đã được gỡ trong PR #36; hiện `apps/web/src/constants` không còn mock data dùng cho luồng sản phẩm.
- `apps/web` đã có `@tanstack/react-query` cho dữ liệu server qua BFF Next.js; auth dùng HttpOnly cookie và `AuthProvider`; realtime dùng `useOrderRealtime` theo từng màn hình; form dùng `react-hook-form`; state UI như mở/đóng sheet, tab, bộ lọc hay giỏ món đang nằm local trong component.
- Đã đối chiếu archive web tham chiếu (không ghi tên/path trong `.zen`): các store ở đó chủ yếu là những store rất nhỏ cho trạng thái mở/đóng sheet và ID item đang sửa của màn hình quản lý; ngoài ra provider toàn cục dùng `persist` cho `sidebarOpen`, `isAuth`/`role` và `socket`, đồng thời đọc token từ localStorage.
- Kiến trúc web hiện tại đã thay thế các phần nhạy cảm của legacy bằng BFF HttpOnly cookie, route guard server, TanStack Query invalidation/refetch và realtime token ngắn hạn theo màn hình.

## Quyết định

- **Không tích hợp Zustand ở thời điểm hiện tại.** Không thêm dependency hay store mới; không tạo lại `apps/web/src/store` nếu chưa có nhu cầu thực tế.
- Server state tiếp tục do TanStack Query quản lý; không mirror dữ liệu order/kitchen/menu/table sang store client.
- State UI theo page tiếp tục đặt trong component hoặc hook local của page; không dùng global store cho mở/đóng sheet hay item đang chọn.
- Các thư mục placeholder trong `apps/web/src/store` đã được xóa ngày 2026-12-20 để repo gọn và nhất quán với quyết định không dùng Zustand.

## Phương án đã cân nhắc

- **Zustand cho toàn bộ state nghiệp vụ:** bị loại vì trùng nguồn sự thật với TanStack Query, dễ stale khi realtime/reconnect hoặc đổi tenant, và phải tự quản lý cache/refetch thủ công.
- **Zustand cho trạng thái mở/đóng sheet và item đang sửa như archive tham chiếu:** bị loại vì các page hiện tại đã điều khiển dialog bằng state local đơn giản; global store làm state khó theo dõi và có thể giữ trạng thái dialog cũ khi điều hướng.
- **Zustand `persist` cho `sidebarOpen`:** chỉ là một boolean nên không đáng thêm dependency; nếu cần có thể lưu bằng localStorage trong phạm vi layout.
- **Giữ `use-media-query` trong `apps/web/src/hooks`:** hook phục vụ shared component `ResponsiveModal` nên thuộc lớp dùng chung, không phải hook riêng của một page.

## Hệ quả

- Giảm số tầng state và tránh hai nguồn dữ liệu cho cùng một màn hình; realtime chỉ cần invalidate/refetch TanStack Query.
- Không thêm dependency runtime; `apps/web/src/store` đã được xóa ngày 2026-12-20.
- Nếu sau này cần state client sống xuyên nhiều route hoặc nhiều widget độc lập cùng đọc/ghi (ví dụ giỏ món khách xuyên trang, draft checkout nhiều bước, hàng đợi thao tác offline), sẽ đánh giá lại Zustand cho đúng phần state client đó. Khi đó:
  - Nếu cần, state dùng chung nhiều page có thể đặt ở `apps/web/src/store` được tạo lại sau khi đánh giá; state riêng một page đặt trong phạm vi page đó.
  - Vẫn không mirror dữ liệu server; ưu tiên React Context + `sessionStorage` nếu nhu cầu đơn giản.

## Kiểm chứng

- Đối chiếu `apps/web/package.json`: chưa có dependency `zustand`; đang dùng `@tanstack/react-query` và `react-hook-form`; `@hookform/resolvers` đã được bổ sung cho form validation.
- Đã kiểm tra và xóa `apps/web/src/store` ngày 2026-12-20; trước khi xóa chỉ có `.gitkeep` trong bốn thư mục, không có store/mock data được dùng.
- Đối chiếu cách dùng state thực tế ở M1–M5 và các tính năng mở rộng: `AuthProvider`, `useOrderRealtime`, query hooks, state local trong các view/container; PR #36 đã gỡ nốt mock UI/placeholder cũ và PR #38 làm mới giao diện bằng Phosphor Icons.
