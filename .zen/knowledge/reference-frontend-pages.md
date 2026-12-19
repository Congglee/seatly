---
title: Danh sách page và khoảng trống frontend Seatly
type: knowledge
status: active
updated: 2026-12-20
last_verified: 2026-12-20
---

# Danh sách page và khoảng trống frontend Seatly

> TL;DR: Đối chiếu [roadmap](roadmap-implementation.md) và [feature catalog](reference-feature-catalog.md) với `apps/web` ngày 2026-12-19: M1 auth/BFF, M2 thực đơn/bàn/QR/guest menu và M3 order/kitchen/realtime đã nối API thật; còn thiếu hoặc còn mock các màn hình session/bill/checkout, service request, báo cáo, cấu hình quán/thanh toán/quota và flow guest gọi nhân viên/thanh toán thủ công thuộc M4.

## 1. Phạm vi và nguồn

- Yêu cầu: [roadmap-implementation.md](roadmap-implementation.md) (M0–M5), [reference-feature-catalog.md](reference-feature-catalog.md) (mức `M`/`P`/`S`/`F`).
- Hiện trạng quan sát: `apps/web/src/app` ngày 2026-12-19; M3 đã nối API/realtime cho guest menu/orders, kitchen và quản lý đơn; các page báo cáo/cấu hình/tài khoản vẫn mock.
- Đã nối API thật qua BFF Next.js: luồng auth M1 (`/login`, `/refresh-token`, BFF `/api/auth/*`, route guard/menu role), M2 (`/t/[token]`, `/guest/menu`, `/manage/dishes`, `/manage/tables`, BFF `/api/menu|tables|sessions|guest/*`) và M3 (`/guest/orders`, `/manage/kitchen`, `/manage/orders`, BFF `/api/orders|kitchen|guest/orders|realtime/*`, Socket.IO). Các màn hình M4 vẫn dùng mock data.
- Danh sách route dưới đây là đề xuất tổ chức; tên route có thể đổi khi triển khai, quan trọng là đủ nhóm màn hình.

## 2. Page cần thiết cho MVP (`M`)

| Page / route đề xuất                                    | Vai trò                                   | Phase | Nội dung chính                                                                                                             | Hiện trạng                                                                                                                                                                                                 |
| ------------------------------------------------------- | ----------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/login`                                                | Staff                                     | M1    | Email + mật khẩu, lỗi đăng nhập, rate limit; logout/refresh ở shell                                                        | Đã nối API thật qua BFF `/api/auth/login` + HttpOnly cookie; đã bỏ nút Google/quên mật khẩu/đăng ký ngoài phạm vi                                                                                          |
| Auth guard + 403/session-expired                        | Staff                                     | M1    | Chặn route theo role, tenant và trạng thái đăng nhập                                                                       | Đã có middleware, server `requireStaffProfile`, `/refresh-token` + error state; đã xác minh chéo tenant 404 trên resource M2                                                                               |
| Staff shell + menu theo role                            | Owner/Employee/Kitchen                    | M1    | Layout staff, menu động theo role, Kitchen tách khỏi khu quản trị                                                          | Đã có `AuthProvider` profile thật, menu/route guard theo role; `/manage/dishes` và `/manage/tables` đã nối API thật                                                                                        |
| `/t/[token]` (alias `/tables/[number]?token=...`)       | Guest                                     | M2    | Validate token QR, mở/join phiên, tên hiển thị tuỳ chọn, cảnh báo phiên dài                                                | Đã nối API thật: preview bàn, mở/join phiên, tên tuỳ chọn cho người mở; người vào sau không nhập tên; alias redirect                                                                                       |
| `/guest/menu`                                           | Guest                                     | M2–M3 | Danh mục, món `ACTIVE`/`SOLD_OUT`/`HIDDEN`, tuỳ chọn phẳng, ghi chú, giỏ, gửi nhiều đợt                                    | Đã nối API thật: danh mục, món, tuỳ chọn active, ẩn `HIDDEN`, badge `SOLD_OUT`, cảnh báo phiên dài; giỏ tuỳ chọn/ghi chú/số lượng, gửi batch idempotent và link sang đơn                                   |
| Quản lý danh mục (sheet trong `/manage/dishes`)         | Owner/Employee                            | M2    | CRUD danh mục món                                                                                                          | Đã có trong nút `Danh mục`: thêm, đổi tên, xoá danh mục rỗng                                                                                                                                               |
| `/manage/dishes` + dialog tuỳ chọn                      | Owner/Employee, ẩn/ngưng theo quyền Owner | M2    | CRUD món, giá, prep time, mô tả, ảnh URL, status mới, tuỳ chọn phẳng, không xoá cứng                                       | Đã nối API thật: tạo/sửa món, ảnh URL, trạng thái `ACTIVE`/`SOLD_OUT`/`HIDDEN`, thêm/đổi tên/tắt/xoá tuỳ chọn                                                                                              |
| `/manage/tables`                                        | Owner/Employee, ngưng bàn chỉ Owner       | M2    | CRUD bàn, sức chứa, `ACTIVE`/`INACTIVE`, trạng thái bận theo phiên, không xoá cứng                                         | Đã nối API thật: tạo/sửa bàn, QR tĩnh, trạng thái bận, mở phiên thay khách, sửa tên hiển thị; ngưng bàn chỉ Owner                                                                                          |
| Xem trước/in QR bàn                                     | Owner/Employee                            | M2    | QR tĩnh token ≥128 bit, link mở bàn, in QR                                                                                 | Đã có QR canvas, copy link `/t/[token]`, mở tab mới và trang in QR; base URL dùng `NEXT_PUBLIC_APP_URL` (fallback localhost)                                                                               |
| `/kitchen` hoặc `/manage/kitchen`                       | Kitchen                                   | M3    | Hàng đợi theo `due_at`, nhãn sắp trễ/trễ, nhận/từ chối/bắt đầu/xong, món vừa xong, không thấy doanh thu                    | Đã nối API thật: hàng đợi `dueAt`, nhãn trễ, nhận/từ chối/bắt đầu/báo xong, món vừa xong, realtime; không hiển thị doanh thu                                                                               |
| `/guest/orders`                                         | Guest                                     | M3    | Theo dõi batch/item status mới, realtime/refetch, huỷ món `PENDING`, ETA/cảnh báo quán đông (P)                            | Đã nối API thật: theo dõi trạng thái theo đợt, huỷ `PENDING`, realtime/refetch khi reconnect; đã bỏ QR thanh toán khỏi M3                                                                                  |
| `/manage/orders`                                        | Owner/Employee                            | M3    | Đơn/món theo phiên, bàn, trạng thái; giao món, huỷ có lý do, lịch sử trạng thái                                            | Đã làm lại theo `OrderBatch`/`OrderItem`: view Đang phục vụ + Lịch sử, giao món, huỷ có lý do, lịch sử trạng thái; realtime                                                                                |
| `/manage/tables/[id]` hoặc `/manage/sessions/[id]`      | Owner/Employee                            | M2–M4 | Chi tiết bàn/phiên: phiên mở, mở phiên thay khách, tên hiển thị, cảnh báo >90 phút, chuyển bàn (P)                         | M2 đã có trong sheet sửa bàn: mở phiên, đổi tên, cảnh báo phiên dài; chưa có trang chi tiết phiên/bill; chuyển bàn (P) chưa làm                                                                            |
| Bill & checkout trong session detail                    | Owner/Employee                            | M4    | Bill từ món chưa huỷ/từ chối, cảnh báo món chưa giao, tiền mặt/VietQR thủ công, số thực nhận, lý do thiếu/thừa, đóng phiên | Đợt 2–3 M4: `CheckoutSessionDialog` trong `/manage/orders` xử lý tiền mặt (`EXACT`/`UNDERPAID`/`OVERPAID`), `ABANDONED_UNPAID`, VietQR (tạo/regenerate QR, trạng thái khách báo chuyển, xác nhận thủ công) |
| `/manage/service-requests` hoặc panel                   | Owner/Employee                            | M4    | Hàng đợi `CALL_STAFF`/`REQUEST_BILL`, nhận/xong/huỷ, timestamp, realtime                                                   | Đợt 1 M4: panel `ServiceRequestQueue` trong `/manage/orders` (hàng đợi realtime, nhận/hoàn tất/huỷ); chưa có page riêng                                                                                    |
| Gọi nhân viên / yêu cầu bill / xem bill & QR phía guest | Guest                                     | M4    | Nút gọi nhân viên, yêu cầu bill, xem bill, QR thanh toán chờ nhân viên xác nhận                                            | Đợt 1 M4: `GuestServiceRequestPanel` gọi nhân viên/yêu cầu thanh toán; đợt 3 M4: `GuestPaymentQrPanel` hiển thị QR, số tiền, nội dung chuyển khoản và báo đã chuyển khoản                                  |
| `/manage/dashboard`                                     | Owner                                     | M4    | Doanh thu ngày theo thực nhận (`Asia/Ho_Chi_Minh`), số phiên, top món; phiên mở, đơn chờ                                   | Có UI mock chart; thiếu số liệu thực nhận, vận hành mỏng, phân quyền Owner                                                                                                                                 |
| `/manage/settings` + cấu hình quán/thanh toán           | Owner                                     | M4/P  | Thông tin quán, tài khoản nhận tiền/VietQR, ngưỡng cảnh báo phiên, buffer, ngưỡng đông, capacity (P)                       | Đợt 3 M4: tab `Nhận tiền` Owner-only cấu hình tài khoản VietQR (`PaymentAccountSection`); cấu hình ngưỡng nghiệp vụ khác để sau                                                                            |
| `/manage/limits` hoặc tab Hạn mức                       | Owner                                     | M4    | Xem read-only 30 bàn/60 món/8 nhân viên và mức đang dùng; cảnh báo khi vượt quota                                          | Chưa có                                                                                                                                                                                                    |
| Audit tối thiểu (page hoặc panel)                       | Owner                                     | M4    | Ai thay đổi món/bàn, lúc nào                                                                                               | Chưa có UI; có thể là panel lịch sử trong chi tiết                                                                                                                                                         |

**Khung dùng chung bắt buộc:** auth session + refresh token, route guard theo role, tenant scoping từ membership, menu theo role, realtime client cho Kitchen/Guest/Staff, loading/empty/error/toast states.

## 3. Hạng mục `P`/`S`/`F` theo page

| Hạng mục                                                 | Mức / Phase | Vị trí                                            | Ghi chú                                                                        |
| -------------------------------------------------------- | ----------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| Quản lý tài khoản nhân viên                              | `P` M1/M4   | `/manage/accounts`                                | Có UI mock; thiếu role Kitchen, đã bỏ xoá cứng; có thể defer dùng seed nếu gấp |
| Employee tạo đơn thay khách                              | `P` M3      | Dialog trong `/manage/orders` hoặc session detail | Có `new-order.tsx` mock cũ, cần cập nhật snapshot/tuỳ chọn                     |
| Chuyển bàn sang bàn trống                                | `P` M2/M4   | Dialog trong session/table detail                 | Chưa có; cắt nếu gấp                                                           |
| Sinh lại QR thanh toán khi bill đổi                      | `P` M4      | Trong checkout                                    | Chưa có; không làm QR tự động kiểu cũ                                          |
| Đóng phiên khách bỏ về `ABANDONED_UNPAID`                | `P` M4      | Action trong checkout                             | Làm nếu kịp                                                                    |
| Cảnh báo mất kết nối Kitchen, ETA, cảnh báo quán đông    | `P` M3/M5   | Thành phần Kitchen/Guest orders                   | Không cần page riêng                                                           |
| Tách thiếu/thừa/bỏ về trong báo cáo                      | `P` M4      | Dashboard/report                                  | Bổ sung sau báo cáo mỏng                                                       |
| Cấu hình ngưỡng nghiệp vụ                                | `P` M1/M4   | Phần cấu hình quán                                | Có thể dùng mặc định nếu gấp                                                   |
| Báo cáo nâng cao 8 nhóm chỉ số                           | `S` sau MVP | Có thể thêm `/manage/reports/*` sau               | Không port lại 3 route báo cáo cũ đã bị xoá khỏi menu                          |
| Landing/register đầy đủ                                  | `S` M5/sau  | `/` redirect `/login` đủ cho MVP                  | Chưa cần page landing                                                          |
| Quên mật khẩu, Google OAuth, 2FA                         | `F`         | Không làm                                         | Đã bỏ các nút khỏi `/login`                                                    |
| QR rotation, kitchen shifts, PlatformAdmin, multi-branch | `F`         | Không làm                                         | Không cần page; đã bỏ đổi QR ở sửa bàn                                         |

## 4. Hiện trạng `apps/web` sau dọn dẹp

| Route hiện tại      | Đang thể hiện                              | Đánh giá                                                                                                                                                 |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                 | Redirect trang chủ theo role hoặc `/login` | Ổn cho MVP; dùng `getRoleHomePath`                                                                                                                       |
| `/login`            | Form đăng nhập + BFF `/api/auth/login`     | Đã nối API thật, set cookie HttpOnly; đã bỏ nút ngoài phạm vi                                                                                            |
| `/t/[token]`        | Preview bàn + mở/join phiên theo QR        | Đã nối API thật qua BFF `/api/guest/*`; hiển thị phiên đang mở, tên tuỳ chọn cho người mở                                                                |
| `/tables/[number]`  | Alias redirect sang `/t/[token]`           | Giữ tương thích link cũ; thiếu token hiển thị hướng dẫn quét lại QR                                                                                      |
| `/guest/menu`       | Menu thật theo phiên + tìm kiếm + giỏ      | Đã nối API thật; danh mục, tuỳ chọn, `SOLD_OUT`/`HIDDEN`, cảnh báo phiên dài; giỏ/gửi món nhiều đợt                                                      |
| `/guest/orders`     | Theo dõi đơn thật theo đợt                 | Đã nối API thật: trạng thái mới, realtime/refetch, huỷ `PENDING`; đợt 1 M4 có gọi nhân viên/yêu cầu thanh toán; đợt 3 M4 có QR VietQR + báo chuyển khoản |
| `/manage/dashboard` | Dashboard chart mock                       | Tái sử dụng layout chart; thay metrics, thực nhận, phân quyền Owner                                                                                      |
| `/manage/orders`    | Đơn đang phục vụ + lịch sử theo batch/item | Đã nối API thật: lọc theo trạng thái/từ khoá, giao món, huỷ có lý do, lịch sử trạng thái; bỏ mock order cũ                                               |
| `/manage/kitchen`   | Hàng đợi bếp thật                          | Đã nối API thật: `dueAt`, nhãn trễ, thao tác state machine, từ chối có lý do, món vừa xong, realtime                                                     |
| `/manage/tables`    | CRUD bàn thật + QR + phiên                 | Đã nối API thật: trạng thái `ACTIVE`/`INACTIVE`, bận/trống, QR + in QR, mở phiên, đổi tên                                                                |
| `/manage/dishes`    | CRUD món thật + danh mục + tuỳ chọn        | Đã nối API thật: danh mục, món, tuỳ chọn phẳng, ảnh URL, trạng thái `ACTIVE`/`SOLD_OUT`/`HIDDEN`                                                         |
| `/manage/accounts`  | CRUD tài khoản mock                        | Mức `P`; nếu giữ phải thêm Kitchen, dùng `INACTIVE` thay xoá                                                                                             |
| `/manage/settings`  | Tab hồ sơ, bảo mật, giao diện              | Chuyển thành cấu hình quán/thanh toán/hạn mức; tab giao diện là polish S                                                                                 |

## 5. Đã loại bỏ khỏi `apps/web` ngày 2026-12-16

- Route redirect `/manage/orders/pending` và `/manage/orders/cooking` cùng submenu tương ứng.
- Khối comment menu báo cáo cũ `/manage/reports/*` không còn dùng.
- Nút đăng nhập Google, quên mật khẩu, đăng ký trên `/login` và component `AuthSwitcher`.
- Chức năng đổi mã QR trong sửa bàn và trường `changeToken` của schema mock.
- Hành động xoá cứng bàn, món, tài khoản khỏi các bảng quản trị.
- Các hằng số payment/token cũ không còn dùng trong `constants/type.ts` và thông báo đặt bàn ngoài phạm vi trong mock notifications.

## 6. Nội dung cũ cần thay ở phase tương ứng

- Mock status/role lệch schema: `MockRole` chưa có Kitchen (auth M1 đã dùng `StaffRole` thật); bàn/món M2 và order M3 đã dùng trạng thái thật; `constants/type.ts` vẫn còn status mock cho account và các page M4.
- `PaymentQRDialog` và copy “hệ thống tự xác nhận” trong guest orders vẫn còn file cũ nhưng không còn dùng ở M3; thanh toán thủ công làm lại ở M4.
- `/manage/orders` đã bỏ mô hình order cũ khỏi luồng chính; các file mock cũ chưa dùng không còn được import, dọn tiếp nếu cần.
- `/manage/settings` còn tab hồ sơ/đổi mật khẩu/giao diện; chuyển sang cấu hình nghiệp vụ ở M4, giữ polish giao diện cho M5.
- Các page báo cáo/cấu hình/tài khoản vẫn dùng mock data; phải nối API thật theo từng slice M4, không coi việc có page là đã hoàn thành tính năng.
