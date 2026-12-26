---
title: Báo cáo đồng bộ chốt ca, SePay và tài liệu (21/12/2026)
type: task
status: active
updated: 2026-12-26
---

# Báo cáo đồng bộ chốt ca, SePay và tài liệu (21/12/2026)

> TL;DR: Đồng bộ thời điểm xác nhận SePay với khóa quán, bổ sung cảnh báo giao dịch đang chờ khi chốt ca, kiểm chứng UI live, cập nhật tài liệu và triển khai cảnh báo ca quá hạn/breakdown theo ngày (`D-045`).

## Kết quả triển khai và kiểm chứng

- **PR #33:** merge `feat/loading-ux` vào `dev` tại `22fa27d` trước khi tách nhánh `fix/shift-sepay-integration`; chưa promote lên staging/main.
- **Sửa thời điểm xác nhận SePay:** `SepayRepository.handleIncomingTransaction` và `resolveReview` tính mốc xác nhận/xử lý sau khi đã lấy khóa `restaurants`; `receivedAt` vẫn giữ thời điểm webhook đến. Tránh giao dịch chờ chốt ca có `confirmedAt` rơi vào cửa sổ ca đã chốt nhưng không có trong snapshot.
- **Cảnh báo chốt ca:** `GET /cashier-shifts/current` trả thêm `pendingSepay` (`count`, `amountVnd`) cho giao dịch `WAITING_SERVICE`/`REVIEW` nhận trong ca; thẻ ca và dialog chốt ca hiển thị cảnh báo riêng, không cộng vào doanh thu. Trang ca thu ngân nghe sự kiện Socket.IO thanh toán/đối soát để làm mới số liệu; ghi quyết định `D-044` và `BR-114`–`BR-115`.
- **Kiểm thử:** thêm 2 ca e2e vào `checkout.e2e-spec.ts` (chờ giao dịch SePay qua ranh giới ca; `confirmedAt` sau khóa `restaurants` đồng thời). Chạy riêng 2/2 đạt. Full `checkout.e2e-spec.ts` đạt 22/23, ca lỗi do flake fixture Neon (`order_items_batch_id_fkey`) và chạy lại riêng đạt 1/1. `menu-tables` 9/9 và `guardrails` 7/7 đạt; `order-kitchen` 4/5 ở lần chạy gộp, ca lỗi là `ErrorEvent` Neon khi mở phiên fixture, chạy lại vẫn gặp flake Neon (không sửa `orders`/`sessions` trong đợt này). API unit 1/1, web unit 10/10, API/web lint + typecheck + build đạt (web build 51 trang/route output). Prettier trên các tệp đã sửa đạt; `verify` của API dừng ở `format:check` vì các tệp generated Prisma không được format (không nằm trong thay đổi).
- **UI Live local (2026-12-21):** chạy API `:8080` + web `:3000`, đăng nhập `owner.b@seatly.local`, tạo dữ liệu test Quán B (bàn/bữa/QR/shift) và gửi webhook SePay thật qua local. Đã xác nhận: (1) trang `/manage/cashier-shifts` tự hiện cảnh báo `Có 1 giao dịch SePay đang chờ xử lý (65.000 ₫)` qua Socket.IO không tải lại trang; doanh thu ca vẫn `0 ₫`; (2) dialog chốt ca hiển thị cảnh báo tương tự; chốt ca lưu `0 ₫`, lịch sử hiển thị chốt bởi Owner; (3) mở ca thứ hai, giao dịch chờ được xác nhận sau khi giao món cuối và trang tự cập nhật `65.000 ₫` / `1 giao dịch` không reload; (4) luồng thứ hai trong cùng ca hiển thị cảnh báo chờ rồi tự cập nhật `130.000 ₫` / `2 giao dịch`, không còn cảnh báo chờ; không có lỗi console. Có 1 lần request refetch BFF trả `500` thoáng qua ngay sau giao món đầu (bấm **Thử lại** hiển thị đúng); lượt thứ hai không lặp lại, chưa xác định nguyên nhân gốc (giống pattern flake Neon đã gặp ở e2e). Đã đóng tab, dừng server và dọn toàn bộ dữ liệu test (shift/bàn/session/payment/QR/audit), xác nhận Quán B trở lại 10 bàn và không còn ca mở.
- **Tài liệu:** đồng bộ quản lý tài khoản nhân viên, chuyển bàn, điều phối bếp nâng cao, chốt ca và quy tắc giao dịch SePay đang chờ; cập nhật `README.md`, `PRODUCT.md`, danh mục tính năng/màn hình, lộ trình, glossary, ràng buộc dữ liệu, `D-044`, `BR-114`–`BR-115`, UC-05/06/07/09, OQ-20.
- **Ca mở quá hạn & breakdown theo ngày (`D-045`, 2026-12-21):** thêm `elapsedMinutes`/`isOverdue` (qua ngày `Asia/Ho_Chi_Minh` hoặc ≥16 giờ) vào `CashierShift`, cảnh báo không chặn trên thẻ ca và dialog chốt ca; không tự đóng ca, vẫn chặn mở ca mới. Lịch sử ca trả `dailyBreakdown` cho ca đã chốt kéo dài qua ≥2 ngày theo `Payment.confirmedAt`; ghi `D-045`, `BR-116`–`BR-117`, đóng `OQ-21`, ghi rõ phạm vi `receivedAt` của cảnh báo SePay trong `D-044`, cập nhật `PRODUCT.md`, `README.md`, glossary, use case, danh mục tính năng/màn hình, lộ trình. Kiểm tra: API/web typecheck, ESLint, Prettier, API unit 1/1, web unit 10/10 đạt; e2e đã bổ sung ca kiểm thử nhưng chưa chạy vì cần ghi fixture vào DB.
- **Đang mở tại thời điểm 2026-12-21:** thay đổi nằm trên nhánh `fix/shift-sepay-integration`, chưa commit/push/PR/deploy; cần rà soát rồi mới đồng bộ staging/main.

## Liên kết

- Hồ sơ task: [m5-hardening](m5-hardening.md)
- Quyết định nghiệp vụ: [decisions-business-log.md](../../../knowledge/domain/decisions-business-log.md)
- Luồng nghiệp vụ: [use-cases-core-flows.md](../../../knowledge/domain/use-cases-core-flows.md)
