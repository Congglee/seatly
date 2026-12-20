---
title: Ghi chú review PR #22 và follow-up M2
type: task
status: active
updated: 2026-12-20
---

# Ghi chú review PR #22 và follow-up M2

> TL;DR: Review PR #22 xác nhận 5 finding, trong đó 2 finding `high` về race mở phiên/ngưng bàn và kiểm tra quyền `HIDDEN` không gắn với thao tác ghi, cùng một biến thể TOCTOU ở trạng thái bàn. PR #22 đã xử lý các lỗi đồng thời/phân quyền bằng transaction + row lock và điều kiện trạng thái; các finding `medium` còn lại được ghi nhận làm follow-up.

## Đã xử lý trong PR #22

- **Race mở phiên và ngưng bàn (`F-001`) + biến thể quyền trạng thái bàn (`M-001`):**
  - `TablesRepository.withLockedTable` mở transaction và khóa dòng `dining_tables` bằng `SELECT ... FOR UPDATE`; `TablesService.updateTable` đọc lại bàn, phiên mở và trạng thái sau khi khóa, kiểm tra quyền trên trạng thái mới nhất rồi mới ghi. `DiningTable.status` chỉ được ghi khi thực sự đổi trạng thái; non-owner không thể ghi đè trạng thái Owner vừa đổi.
  - `SessionsRepository.openOrJoinGuestSession` và `openStaffSession` khóa dòng bàn trước khi đọc lại trạng thái bàn/quán và kiểm tra phiên đang mở, nên thao tác mở phiên và ngưng bàn tuần tự hóa trên cùng row lock.
- **Quyền `HIDDEN` không gắn với ghi (`F-002`):**
  - `MenuRepository.updateItem` nhận `expectedStatus` và thêm điều kiện `status` vào `updateMany` cho non-owner; `MenuService.updateItem` và `updateItemStatus` truyền trạng thái đã đọc để chặn ghi đè `HIDDEN`. Trường hợp xung đột trả `409 Error.MenuItemStatusConflict`; web map sang thông báo tiếng Việt.

## Follow-up chưa xử lý trong PR #22

- **`F-003` (medium) — QR token và session ID trong log:** `apps/api/src/app.module.ts` cấu hình Pino ghi `req.url`/`req.params` vào `logs/app.log`; các route guest mới đặt `qrToken`/`sessionId` trong path. Cần redact tham số nhạy cảm trước khi log (hoặc dùng route pattern) trước khi lên production/M3–M4; chưa xử lý trong đợt sửa này.
- **`F-004` (medium) — Mất draft form khi sửa tuỳ chọn món:** `EditDish` reset form theo object `dish`; mutation tuỳ chọn invalidate danh sách món nên refetch làm mất các trường chưa lưu. Hướng sửa: chỉ reset khi mở sheet hoặc đổi `dish.id`, giữ draft khi chỉ refetch options; chưa xử lý trong đợt này.
- **`F-005` (medium) — Trạng thái bàn/cảnh báo phiên bị stale:** `useTablesQuery` không có `refetchInterval`, `QueryProvider` tắt `refetchOnWindowFocus`, còn `elapsedMinutes`/`isLongSession` tính tại thời điểm API query. Cần thêm polling ngắn cho màn hình quản lý bàn (và cân nhắc guest session) nếu muốn cảnh báo tự cập nhật trong M2, hoặc quyết định chấp nhận defer sang realtime M3; chưa xử lý trong đợt này.

## Cập nhật trạng thái (2026-12-20)

- **PR #22:** đã merge vào `dev` tại `2563b86` (2026-12-18).
- **`F-003`:** vẫn mở — `apps/api/src/app.module.ts` vẫn log `req.url`/`req.params` chứa QR token/session ID; chưa redact.
- **`F-004`:** vẫn mở — `EditDish` vẫn `form.reset` theo object `dish` nên refetch sau mutation tuỳ chọn có thể ghi đè draft.
- **`F-005`:** cải thiện một phần ở M4/M5 — `EditTable` có `useOrderRealtime` và invalidate `['tables']` khi thanh toán/đóng phiên lúc sheet mở; danh sách bàn chưa có polling/realtime liên tục, vẫn nên theo dõi trước production.
- M2 cũng được bổ sung upload ảnh món ở PR #24 (UploadThing), ngoài phạm vi review này.

## Kiểm chứng

- Pass (2026-12-18): `pnpm --filter @seatly/api typecheck`, `pnpm --filter @seatly/api lint`, `pnpm --filter @seatly/web typecheck`, `pnpm --filter @seatly/web lint`, `pnpm --filter @seatly/api test` (1/1).
- Chưa chạy tại thời điểm review: `pnpm --filter @seatly/api test:e2e`; về sau M2–M5 đã có e2e cho menu/bàn/phiên, nhưng các finding trên chưa có test hồi quy riêng.

## Liên kết

- Task entry: [menu-tables-qr.md](menu-tables-qr.md)
