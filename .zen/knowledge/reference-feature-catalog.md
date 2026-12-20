---
title: Danh mục tính năng và phân loại ưu tiên Seatly
type: knowledge
status: active
updated: 2026-12-20
---

# Danh mục tính năng và phân loại ưu tiên Seatly

> TL;DR: Danh mục này bổ sung cho [lộ trình triển khai](roadmap-implementation.md): chia phạm vi sản phẩm theo nhóm chức năng, gắn từng tính năng với mức ưu tiên `M` (bắt buộc), `P` (ưu tiên), `S` (nên phát triển thêm), `F` (tương lai xa), phase dự kiến và ghi chú quyết định/quy tắc liên quan. MVP chỉ gồm các mục `M`; khi deadline gấp, cắt `P → S → F` và giữ nguyên `M`.

## 1. Cách đọc

- Nguồn phạm vi: roadmap M0–M5, tài liệu nghiệp vụ `D-*`/`BR-*`/`UC-*`, schema rev2 21 bảng.
- `Phase` cho biết nơi dự kiến triển khai; khi thứ tự phase và mức ưu tiên xung đột, mức ưu tiên thắng.
- Mục `F` ghi rõ điểm ngoài phạm vi hoặc cần quyết định mới; không tự đưa vào MVP.
- Mã tham chiếu trong ngoặc là nguồn kiểm tra khi cần chi tiết quy tắc.

| Mức | Tên                 | Ý nghĩa                                                   | Khi deadline gấp           |
| --- | ------------------- | --------------------------------------------------------- | -------------------------- |
| `M` | Bắt buộc phải có    | Thuộc MVP core/demo nghiệm thu                            | Không cắt                  |
| `P` | Ưu tiên             | Nên có trong MVP mở rộng hoặc ngay sau core               | Cắt nếu không đủ thời gian |
| `S` | Nên phát triển thêm | Sau MVP; tăng độ hoàn thiện/giá trị sử dụng               | Không làm trước `M`        |
| `F` | Tương lai xa        | Ngoài phạm vi hiện tại; cần quyết định/schema/hạ tầng mới | Chỉ làm sau quyết định mới |

## 2. Danh mục theo nhóm chức năng

### 2.1. Nền tảng, dữ liệu & vận hành

| Tính năng                                                                                                                                    | Mức | Phase  | Ghi chú                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------ | ----------------------------------------------------------------------------------------------------------- |
| Monorepo pnpm + Turborepo với `apps/api`, `apps/web`, `packages/shared`                                                                      | `M` | M0     | Nền đã có; giữ ổn định khi thêm module                                                                      |
| Hợp đồng Zod và type dùng chung trong `@seatly/shared`                                                                                       | `M` | M0     | Tránh lệch contract API–web                                                                                 |
| Hạ tầng API nền: config env, Pino, validation/serialization Zod, filter lỗi, health, Swagger, Helmet, throttler, auth guard mặc định private | `M` | M0     | Nền cho mọi route; route công khai phải khai báo rõ                                                         |
| Chốt `business-analysis` và các `OQ-DB` chặn; materialize `schema.prisma` rev2, migration, `prisma validate`                                 | `M` | M0     | Gate trước khi code nghiệp vụ trên DB                                                                       |
| Seed nền 2–3 quán, 30 bàn/quán, món, tuỳ chọn, phiên, đơn mẫu                                                                                | `M` | M0     | Dùng cho test cô lập tenant và demo                                                                         |
| CI lint/typecheck/test/build + `.env.example` và cấu hình môi trường local                                                                   | `M` | M0     | CI GitHub Actions chạy lint/typecheck/test/build; e2e chưa nằm trong CI                                     |
| Hạ tầng gửi email giao dịch (Resend + React Email)                                                                                           | `S` | M5/sau | Đã có `EmailService` + template `OtpEmail` ở PR #26; chưa nối luồng OTP/quên mật khẩu và chưa có test riêng |
| Unit/integration test cho quy tắc trọng yếu: tenant, một phiên mở/bàn, state machine, payment, quota, idempotency                            | `M` | M1–M5  | Đã có 10 suite e2e/54 test + web unit 9/9; Neon đôi lúc lỗi tạm thời khi chạy full dài                      |

### 2.2. Danh tính, tenant & phân quyền

| Tính năng                                                                | Mức | Phase        | Ghi chú                                                                                                                    |
| ------------------------------------------------------------------------ | --- | ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập staff (Owner/Employee/Kitchen) bằng email + mật khẩu, lưu hash | `M` | M1           | Chốt `users.password_hash` ở M0                                                                                            |
| Refresh token, logout, thu hồi token                                     | `M` | M1           | Chốt TTL/rotation (`OQ-DB-08`)                                                                                             |
| Membership user–quán–vai trò; một user một quán/vai trò                  | `M` | M1           | Nguồn quyền và tenant                                                                                                      |
| Role guard theo hành động cho Owner/Employee/Kitchen                     | `M` | M1           | Owner toàn quyền; Kitchen chỉ hàng đợi; Employee bị chặn cấu hình/hạn mức/ngưng mục                                        |
| Tenant scoping từ membership; chặn truy cập chéo quán (403/404)          | `M` | M1           | Không tin `restaurantId` từ client                                                                                         |
| Route guard + menu staff theo role                                       | `M` | M1           | Nối UI shell hiện có với auth thật                                                                                         |
| Giới hạn đăng nhập 5 lần/phút theo email và IP                           | `M` | M1           | `BR-100`                                                                                                                   |
| Quản lý tài khoản nhân viên: Owner tạo/sửa/ngưng, gán role               | `P` | M1/M4        | Dùng seed trước nếu gấp                                                                                                    |
| Quên mật khẩu/OTP, OAuth2, 2FA                                           | `F` | Tương lai xa | Chưa có nghiệp vụ/quyết định; PR #26 đã có `EmailService` (Resend) + template `OtpEmail`, chưa nối luồng OTP/quên mật khẩu |
| PlatformAdmin, multi-branch, subscription                                | `F` | Tương lai xa | Ngoài phạm vi `D-020`                                                                                                      |

### 2.3. Thực đơn & quản lý món

| Tính năng                                                                 | Mức | Phase        | Ghi chú                                                                                                                                                      |
| ------------------------------------------------------------------------- | --- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CRUD danh mục và món (tên, giá VND, prep time, mô tả, ảnh URL)            | `M` | M2           | `D-026`; ảnh lưu URL                                                                                                                                         |
| Tuỳ chọn phẳng theo món, chọn nhiều, không nhóm/min-max/đổi giá           | `M` | M2           | `D-014`, `D-023`                                                                                                                                             |
| Trạng thái món `ACTIVE`/`SOLD_OUT`/`HIDDEN` và quyền bật/tắt              | `M` | M2           | `BR-102`                                                                                                                                                     |
| Không xoá cứng món; chỉ ẩn/ngưng; chỉ Owner được ngưng/ẩn                 | `M` | M2           | `BR-030`                                                                                                                                                     |
| Guest menu: danh mục, món đang bán, tuỳ chọn, trạng thái bán              | `M` | M2           | `HIDDEN` không hiện; `SOLD_OUT` không đặt được                                                                                                               |
| Tìm kiếm/lọc món theo danh mục/trạng thái                                 | `P` | M2           | UI đã có; backend filter nếu kịp                                                                                                                             |
| Sắp xếp thứ tự món/danh mục, bật/tắt danh mục (`sort_order`, `is_active`) | `P` | M2           | Cắt nếu gấp; cần bổ sung DB                                                                                                                                  |
| Upload ảnh món lên storage riêng                                          | `S` | Sau MVP      | Đã làm sớm ở PR #24: UploadThing qua `POST /uploads/images` (Owner/Employee), JPG/PNG/WEBP ≤4MB, lưu URL vào `menu_items.image_url`; chưa có cleanup file cũ |
| Tuỳ chọn đổi giá/nhóm min-max; quản lý kho/công thức/giá vốn              | `F` | Tương lai xa | `D-020`, `OQ-05`                                                                                                                                             |

### 2.4. Bàn & QR

| Tính năng                                                      | Mức | Phase        | Ghi chú                      |
| -------------------------------------------------------------- | --- | ------------ | ---------------------------- |
| CRUD bàn: số bàn, sức chứa, trạng thái `ACTIVE`/`INACTIVE`     | `M` | M2           | Không xoá cứng; chỉ ngưng    |
| QR tĩnh theo bàn, token ≥128 bit, link mở bàn; xem trước/in QR | `M` | M2           | `BR-100`; `D-024`            |
| Chỉ Owner được ngưng/ẩn bàn                                    | `M` | M2           | `BR-030`                     |
| QR rotation/QR ngắn hạn/chống quét từ xa                       | `F` | Tương lai xa | `OQ-02`; rủi ro đã chấp nhận |

### 2.5. Phiên phục vụ & khách

| Tính năng                                                                                      | Mức | Phase        | Ghi chú                             |
| ---------------------------------------------------------------------------------------------- | --- | ------------ | ----------------------------------- |
| Quét QR mở phiên mới nếu bàn trống hoặc join phiên đang mở                                     | `M` | M2           | `BR-001`..`BR-003`                  |
| Một phiên mở tối đa mỗi bàn (DB + service)                                                     | `M` | M2           | Partial unique; test quét hai lần   |
| Phiên dùng chung nhiều thiết bị, không token thiết bị                                          | `M` | M2           | `D-024`                             |
| Tên hiển thị tuỳ chọn (mặc định "Bàn X"; người mở đặt, staff sửa, người sau không)             | `M` | M2           | `D-015`, `BR-008`                   |
| Owner/Employee mở phiên thay khách                                                             | `M` | M2           | `D-002`, `BR-002`                   |
| Cảnh báo phiên dài: khách thấy thời lượng + món chưa thanh toán; staff cảnh báo ngưỡng 90 phút | `M` | M2           | `BR-007`; ngưỡng cấu hình theo quán |
| Trạng thái bàn trống/có khách phản ánh theo phiên đang mở                                      | `M` | M2           | `BR-006`                            |
| Chuyển bàn sang bàn trống, giữ món/lịch sử, ghi log                                            | `P` | M2/M4        | `D-016`; cắt ngay nếu gấp           |
| Gộp bàn                                                                                        | `F` | Tương lai xa | `D-020`, `OQ-03`                    |
| Tự động đóng phiên                                                                             | `F` | Tương lai xa | Đã loại ở `D-003`                   |

### 2.6. Gọi món, bếp & realtime

| Tính năng                                                                                                              | Mức | Phase        | Ghi chú                                   |
| ---------------------------------------------------------------------------------------------------------------------- | --- | ------------ | ----------------------------------------- |
| Gửi món nhiều đợt: tạo `OrderBatch` + `OrderItem`; bếp thấy món ngay khi khách gửi, không qua nhân viên xác nhận       | `M` | M3           | `BR-020`, `D-004`; món vào `PENDING`      |
| Snapshot tên, giá, tuỳ chọn, ghi chú tại thời điểm gửi                                                                 | `M` | M3           | `BR-021`                                  |
| Idempotency key chống gửi trùng batch (unique theo phiên)                                                              | `M` | M3           | `OQ-10`; chốt ràng buộc ở M0              |
| Gộp hiển thị món cùng món + cùng tập tuỳ chọn + cùng ghi chú                                                           | `P` | M3           | `BR-031`; dữ liệu vẫn lưu item            |
| Khách huỷ món khi `PENDING`; Owner/Employee huỷ trạng thái sau có lý do; Kitchen từ chối chỉ khi `PENDING`/`ACCEPTED`  | `M` | M3           | `BR-023`, `BR-024`                        |
| State machine `PENDING→ACCEPTED→PREPARING→READY→SERVED`; `REJECTED`/`CANCELLED` đúng quyền; ghi lịch sử mọi lần chuyển | `M` | M3           | `D-005`, `BR-025`..`BR-027`               |
| Chống hai Kitchen cùng nhận một món (transaction/optimistic lock)                                                      | `M` | M3           | `BR-026`                                  |
| Hàng đợi bếp sắp theo `dueAt`; tính `dueAt = gửi + prep + buffer 5'`; nhãn sắp trễ/trễ                                 | `M` | M3           | `BR-040`..`BR-043`                        |
| Kitchen chỉ thấy hàng đợi hoạt động + món vừa xong; không thấy doanh thu                                               | `M` | M3           | `BR-047`                                  |
| Realtime Socket.IO: room theo quán/vai trò/phiên; sự kiện phiên/batch/món/trạng thái bán/yêu cầu/thanh toán            | `M` | M3–M4        | `BR-095`..`BR-097`; REST là nguồn sự thật |
| Guest theo dõi trạng thái món; refetch khi nối lại                                                                     | `M` | M3           | `BR-095`; `BR-099` kiểm tra ở M5          |
| Kitchen cảnh báo mất kết nối trong 5 giây, refetch trước thao tác                                                      | `P` | M3/M5        | `BR-099`                                  |
| ETA cơ bản khoảng 5 phút, capacity mặc định 2, thông báo "lâu hơn dự kiến"                                             | `P` | M3           | `BR-045`, `BR-046`                        |
| Cảnh báo quán đông (≥20 món chưa xong hoặc lâu nhất >15 phút)                                                          | `P` | M3           | `BR-042`                                  |
| Cờ gấp do Owner/Employee đặt, giảm `dueAt` 5 phút; Kitchen chỉ thấy                                                    | `S` | Sau MVP      | `BR-044`; roadmap để sau                  |
| Employee tạo đơn thay khách, ghi `created_by_membership_id`                                                            | `P` | M3           | `D-028`, `BR-101`; cắt nếu gấp            |
| Ca bếp (`kitchen_shifts`)                                                                                              | `S` | Sau MVP      | `OQ-DB-11`; cần bảng mới                  |
| ETA tự hiệu chỉnh theo dữ liệu thực                                                                                    | `F` | Tương lai xa | `OQ-06`                                   |

### 2.7. Yêu cầu dịch vụ

| Tính năng                                                                                                   | Mức | Phase   | Ghi chú                                 |
| ----------------------------------------------------------------------------------------------------------- | --- | ------- | --------------------------------------- |
| Gọi nhân viên `CALL_STAFF` và yêu cầu bill `REQUEST_BILL`                                                   | `M` | M4      | `BR-055`                                |
| Tối đa một yêu cầu mở mỗi loại/phiên; bấm lại trả yêu cầu hiện có                                           | `M` | M4      | `BR-057`                                |
| Trạng thái `PENDING→ACKNOWLEDGED→DONE`, có `CANCELLED`; khách huỷ khi `PENDING`, sau đó Owner/Employee đóng | `M` | M4      | `BR-056`, `BR-058`                      |
| Realtime cho yêu cầu + lưu timestamp tạo/nhận/xong; không chat/ghi chú tự do                                | `M` | M4      | `BR-059`, `BR-097`                      |
| Chỉ Owner/Employee xử lý yêu cầu                                                                            | `M` | M4      | Kitchen không tham gia hàng đợi yêu cầu |
| Thời gian phản hồi yêu cầu trong báo cáo                                                                    | `S` | Sau MVP | `BR-059`; thuộc báo cáo nâng cao        |

### 2.8. Thanh toán & đóng phiên

| Tính năng                                                                                                                                                     | Mức | Phase        | Ghi chú                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ | ------------------------------------------------------ |
| Lập bill từ món chưa `CANCELLED`/`REJECTED`; cảnh báo món chưa `SERVED` khi đóng; huỷ món đã làm có lý do và đánh dấu hao hụt                                 | `M` | M4           | `BR-065`, `BR-066`, `BR-103`                           |
| Thanh toán tiền mặt; nhập số thực nhận; phân loại `EXACT`/`UNDERPAID`/`OVERPAID`; thiếu có lý do; không hoàn tiền                                             | `M` | M4           | `BR-067`, `BR-069`                                     |
| Thanh toán VietQR thủ công: cấu hình tài khoản nhận tiền của quán, sinh QR đúng số tiền + nội dung tham chiếu, khách báo chuyển, nhân viên đối chiếu xác nhận | `M` | M4           | `BR-072`; chốt format `payment_reference` (`OQ-DB-09`) |
| Chỉ Owner/Employee xác nhận thanh toán; Kitchen bị chặn                                                                                                       | `M` | M4           | `BR-068`                                               |
| Xác nhận thanh toán đóng phiên, trả bàn trống, chặn món mới; một khoản thanh toán mỗi phiên; không có trạng thái `PAID` trên món                              | `M` | M4           | `BR-029`, `BR-067`, `BR-070`, `D-021`                  |
| Đóng phiên khách bỏ về (`ABANDONED_UNPAID`); bill vẫn ghi đủ và tách báo cáo                                                                                  | `P` | M4           | `BR-071`; làm nếu kịp                                  |
| Huỷ phiên `VOIDED` có lý do, phân biệt với `ABANDONED_UNPAID`                                                                                                 | `S` | Sau MVP      | `OQ-DB-14` cần chốt trước                              |
| Sinh lại QR thanh toán và vô hiệu QR cũ khi bill đổi                                                                                                          | `P` | M4           | `OQ-11`; QR chỉ hiện ở màn hình đóng phiên             |
| Webhook thanh toán, đối soát tự động, hoàn tiền, tranh chấp                                                                                                   | `F` | Tương lai xa | `D-020`, `D-021`                                       |
| Tách bill, công nợ/đòi nợ khách bỏ về                                                                                                                         | `F` | Tương lai xa | `D-020`, `OQ-04`, `OQ-14`                              |

### 2.9. Báo cáo, cấu hình quán, audit & hạn mức

| Tính năng                                                                                                                       | Mức | Phase        | Ghi chú                                  |
| ------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ | ---------------------------------------- |
| Dashboard/báo cáo mỏng: doanh thu ngày theo số thực nhận (`Asia/Ho_Chi_Minh`), số phiên, top món                                | `M` | M4           | `D-019`, `BR-073`; chỉ Owner             |
| Dashboard vận hành mỏng: phiên đang mở, đơn chờ                                                                                 | `M` | M4           | Thuộc MVP theo roadmap                   |
| Phân quyền báo cáo: chỉ Owner; Employee/Kitchen bị chặn                                                                         | `M` | M4           | `BR-080`                                 |
| Tách thiếu/thừa/bỏ về trong báo cáo                                                                                             | `P` | M4           | `BR-069`, `BR-071`, `BR-073`; nếu kịp    |
| Báo cáo nâng cao 8 nhóm chỉ số: tỷ lệ từ chối, thời gian chế biến, tỷ lệ đúng hẹn, thời gian phản hồi yêu cầu, phân bố theo giờ | `S` | Sau MVP      | `D-019`; roadmap để sau                  |
| Audit tối thiểu thay đổi món/bàn: ai, lúc nào                                                                                   | `M` | M4           | `BR-082`                                 |
| Audit before/after đầy đủ và mở rộng phiên/đơn/thanh toán                                                                       | `S` | Sau MVP      | `BR-082`; cần bổ sung cột `audit_logs`   |
| Quota cơ bản: chặn cứng 30 bàn/60 món/8 nhân viên khi tạo/kích hoạt, kiểm tra transaction, thông báo số cụ thể                  | `M` | M4           | `D-017`, `BR-083`..`BR-085`              |
| Owner xem hạn mức (chỉ đọc; không sửa)                                                                                          | `M` | M4           | `BR-086`; `OQ-01` không có PlatformAdmin |
| Cấu hình quán: cảnh báo phiên, buffer, ngưỡng đông, capacity (mặc định + UI chỉnh sửa nếu kịp)                                  | `P` | M1/M4        | `BR-007`, `BR-040`, `BR-042`, `BR-046`   |
| Sửa hạn mức qua giao diện/PlatformAdmin                                                                                         | `F` | Tương lai xa | `OQ-01`, `D-020`                         |
| Chính sách lưu trữ, sao lưu, xoá dữ liệu dài hạn                                                                                | `F` | Tương lai xa | `OQ-07`                                  |
| Module ngoài phạm vi khác: đặt bàn, giao hàng, loyalty/marketing, ERP/HR, POS/máy in, tên miền riêng, phân tích nâng cao/AI     | `F` | Tương lai xa | `D-020`                                  |

### 2.10. Giao diện theo vai trò & trải nghiệm

| Tính năng                                                                                                    | Mức | Phase        | Ghi chú                                              |
| ------------------------------------------------------------------------------------------------------------ | --- | ------------ | ---------------------------------------------------- |
| Guest mobile flow: join/nhập tên, menu, giỏ/gửi món, theo dõi đơn, gọi nhân viên/yêu cầu bill, QR thanh toán | `M` | M2–M4        | Nối UI shell hiện có với API thật                    |
| Kitchen screen: hàng đợi, nhận/từ chối/bắt đầu/xong                                                          | M   | M3           | BR-047; cảnh báo mất kết nối là mục P ở nhóm gọi món |
| Owner/Employee screens: quản lý món, bàn, đơn, yêu cầu, thanh toán, báo cáo, cấu hình                        | `M` | M2–M4        | Dùng layout hiện có của `apps/web`                   |
| Giao diện tiếng Việt, responsive (guest mobile, staff desktop), trạng thái loading/empty/error và toast      | `M` | M1–M5        | `D-022`                                              |
| Polish UI: dark mode, animation, landing/register đầy đủ                                                     | `S` | M5/sau MVP   | Roadmap polish ở M5; landing chưa có                 |
| Đa ngôn ngữ (i18n)                                                                                           | `F` | Tương lai xa | `D-022`; hiện chỉ tiếng Việt                         |

### 2.11. Demo, chất lượng & bàn giao

| Tính năng                                                                    | Mức | Phase        | Ghi chú                                                                                                               |
| ---------------------------------------------------------------------------- | --- | ------------ | --------------------------------------------------------------------------------------------------------------------- |
| E2E luồng demo chính: QR → gọi 2 đợt → bếp → giao món → thanh toán → báo cáo | `M` | M5           | Đã xong: `demo-flow.e2e-spec.ts`; 10 suite/54 test, chạy riêng pass; full run có thể gặp Neon transient               |
| Seed sạch và lệnh reset dữ liệu demo                                         | `M` | M5           | Đã xong: `db:reset-demo` reset 3 tenant seed A/B/C, giữ tenant khác, đã chạy thử trên Neon                            |
| Demo script quán B: 10 bàn, 3 danh mục, 10 món, 10 bàn; tài khoản demo       | `M` | M5           | Còn lại: README + demo script + tài khoản demo                                                                        |
| Xử lý lỗi phổ biến, thông báo tiếng Việt; kiểm tra realtime mất mạng/nối lại | `M` | M5           | Đã xong phần chính: retry online/visibility, terminal token toast, mapping lỗi, web unit 9/9; UI live Chrome DevTools |
| Đo nhanh hiệu năng API đọc/ghi                                               | `P` | M5           | Đã xong: `benchmark:api` (p50 đọc 124–500ms, ghi 843–1260ms trên local + Neon; tuần tự, chưa load test)               |
| README: lệnh chạy, seed, tài khoản demo, kiến trúc ngắn, demo script         | `M` | M5           | Còn lại: root `README.md` hiện mới có tiêu đề                                                                         |
| Ảnh chụp màn hình cho báo cáo                                                | `P` | M5           | Còn lại                                                                                                               |
| Đóng gói repo/demo chạy local                                                | `M` | M5           | Còn lại; ưu tiên demo local trước                                                                                     |
| Public release nếu cần                                                       | `S` | M5/sau       | Còn lại; cắt nếu demo local đủ                                                                                        |
| Load test đầy đủ, cam kết p95 production                                     | `F` | Tương lai xa | `BR-098` là mục tiêu, chưa đo                                                                                         |

## 3. Liên kết

- [Lộ trình triển khai](roadmap-implementation.md)
- [Danh sách page và khoảng trống frontend](reference-frontend-pages.md)
- [Quy tắc nghiệp vụ](domain/rules-business-rules.md)
- [Nhật ký quyết định](domain/decisions-business-log.md)
- [Use case lõi](domain/use-cases-core-flows.md)
- [Tổng quan schema](architecture/database/schema-overview.md)
