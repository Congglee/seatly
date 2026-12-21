---
title: Hướng dẫn thao tác trình diễn Seatly từng bước
type: knowledge
status: active
updated: 2026-12-21
last_verified: 2026-12-21
---

# Hướng dẫn thao tác trình diễn Seatly từng bước

> TL;DR: Đi theo một bàn qua 6 chặng: khách 1 gọi đợt 1 → khách 2 gọi đợt 2 → bếp xử lý → giao món và xử lý yêu cầu → thu tiền, đóng phiên → chủ quán xem báo cáo, ca thu ngân và đối soát. Mỗi chặng ghi rõ ai làm, bấm gì, nói gì và thấy gì.

## Mục đích và cách dùng

Tài liệu này là bản thao tác chi tiết cho [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md) (10 luồng F01–F10, nhóm chức năng và mức ưu tiên). Quy tắc nghiệp vụ đầy đủ nằm ở [Danh mục tính năng](reference-feature-catalog.md), [Màn hình và luồng trình diễn](reference-frontend-pages.md) và [Luồng nghiệp vụ](domain/use-cases-core-flows.md).

Nhãn giao diện trong tài liệu được ghi theo mã nguồn ngày 21/12/2026 (`apps/web/src/app`). Khi đổi nhãn nút hoặc đường dẫn, cập nhật lại tài liệu này.

## Trước khi vào phòng

Bảng dưới cho biết mỗi cửa sổ đăng nhập bằng tài khoản nào và mở sẵn trang nào.

| Cửa sổ           | Đăng nhập                 | Mở sẵn                              |
| ---------------- | ------------------------- | ----------------------------------- |
| Owner            | `owner.b@seatly.local`    | **Tổng quan** (`/manage/dashboard`) |
| Phục vụ          | `employee.b@seatly.local` | **Đơn hàng** (`/manage/orders`)     |
| Bếp              | `kitchen.b@seatly.local`  | **Bếp** (`/manage/kitchen`)         |
| Khách 1, Khách 2 | Không cần đăng nhập       | 2 cửa sổ ẩn danh / 2 điện thoại     |

- Mật khẩu nhân viên là giá trị `SEED_STAFF_PASSWORD` trong `apps/api/.env`. Dùng tài khoản của **Quán B - Demo** (10 bàn).
- Lấy link QR của một bàn trống (ví dụ **Bàn 3**): vào **Bàn** → mở bàn → mục **Mã QR của bàn** → sao chép URL. Trên laptop có thể mở link này ở 2 cửa sổ ẩn danh; nếu quét bằng điện thoại thật, kiểm tra link mở được từ điện thoại.
- Ghi lại số **Doanh thu thực nhận** hôm nay ở **Tổng quan** để cuối buổi so sánh.
- Nếu muốn trình diễn **Ca thu ngân**: vào **Ca thu ngân** → nhập **Tiền mặt đầu ca** (ví dụ `500000`) → bấm **Mở ca thu ngân** trước khi khách thanh toán.
- Nếu dữ liệu cũ còn bẩn, có thể chạy `pnpm --filter @seatly/api db:reset-demo` (chỉ reset 3 quán mẫu A/B/C; xem [data-constraints](domain/data-constraints.md)).

## Chặng 1 — Khách vào bàn và gọi đợt 1 (F02, F04)

**Ai làm:** Khách 1 · **Ở đâu:** link QR bàn trống, `/guest/menu`

1. Quét mã QR của bàn trống (hoặc mở link `/t/<token>`).
2. Nhập **Tên hiển thị của bàn (tuỳ chọn)** → bấm **Vào bàn**.
3. Ở trang **Thực đơn**: chọn món, bấm dấu **+**, chọn tùy chọn nếu có → bấm **Xem giỏ & gửi món**.
4. Thêm ghi chú cho bếp nếu muốn → bấm **Gửi món**.

- **Nói:** "Khách không cần tài khoản. Mỗi lần gửi là một đợt mới, bếp nhận được ngay."
- **Thấy:** **Đơn của bạn** hiện đợt 1, món ở trạng thái "Chờ bếp nhận". Bên **Bếp** món xuất hiện ngay.

## Chặng 2 — Khách 2 vào chung bàn và gọi thêm (F02, F04)

**Ai làm:** Khách 2 · **Ở đâu:** link QR bàn đó

1. Quét đúng mã QR đó.
2. Màn hình báo bàn đang có phiên → nhập tên (nếu muốn) → bấm **Tham gia phiên**.
3. Chọn 1 món khác → bấm **Xem giỏ & gửi món** → bấm **Gửi món**.

- **Nói:** "Quét sau vào chung phiên đang mở, không tạo phiên mới. Cả bàn dùng chung một hóa đơn."
- **Thấy:** cả 2 điện thoại đều thấy 2 đợt trong **Đơn của bạn**; bên **Bếp** có đủ 2 đợt.

## Chặng 3 — Bếp xử lý món (F05)

**Ai làm:** Bếp · **Ở đâu:** **Bếp** (`/manage/kitchen`)

1. Tìm thẻ món của bàn → bấm **Nhận món** → bấm **Bắt đầu làm**.
2. Chọn 1 món để minh họa hết hàng → bấm **Từ chối** → nhập lý do (ví dụ "Hết nguyên liệu") → bấm **Từ chối món**.
3. Với các món còn lại: bấm **Báo xong**.

- **Chỉ tay nhanh:** món giống nhau được gom nhóm; thẻ **Hiệu suất bếp hôm nay**. Banner **Quán đang đông** chỉ hiện khi từ 20 phần chưa xong hoặc có món chờ quá 15 phút, không thấy cũng bình thường.
- **Nói:** "Bếp chỉ báo món xong. Món xong chưa tính là đã giao."
- **Thấy:** khách thấy trạng thái món đổi realtime: "Đang chế biến" → "Sẵn sàng phục vụ". Món bị từ chối không còn trong bill.

## Chặng 4 — Giao món và xử lý yêu cầu (F06)

**Ai làm:** Khách + Phục vụ · **Ở đâu:** `/guest/orders`, **Đơn hàng** (`/manage/orders`)

1. Khách: trong **Đơn của bạn** → mục **Hỗ trợ tại bàn** → bấm **Gọi nhân viên** (có thể bấm thêm **Yêu cầu thanh toán**).
2. Phục vụ: ở **Đơn hàng**, khu **Yêu cầu từ khách** → bấm **Nhận** → bấm **Hoàn tất**.
3. Cũng ở **Đơn hàng**: món nào có nút **Xác nhận đã giao** → bấm lần lượt cho hết món. Muốn minh họa cảnh báo món chưa giao khi thanh toán thì để lại 1 món chưa bấm.

- **Nói:** "Yêu cầu tính tiền mới chỉ là báo, chưa phải đã thu tiền. Món ở trạng thái Sẵn sàng phục vụ chưa tính là đã giao; nhân viên xác nhận xong mới thành Đã phục vụ."
- **Thấy:** khách thấy yêu cầu được xử lý; món chuyển "Đã phục vụ"; bên **Bếp** không còn món trong hàng đợi.

## Chặng 5 — Thu tiền và đóng phiên (F07)

**Ai làm:** Phục vụ · **Ở đâu:** **Đơn hàng** hoặc **Bàn**

1. Ở **Đơn hàng**, trên thẻ của bàn → bấm **Thanh toán**. Hoặc vào **Bàn** → mở bàn → **Thanh toán & đóng phiên**.
2. Trong hộp thoại **Thanh toán & đóng phiên** → chọn **Tiền mặt**.
3. Ở ô **Số tiền thực nhận**: nhập thiếu một chút (ví dụ thiếu 10.000 ₫) → hiện **Cần nhập lý do** → nhập **Lý do thiếu tiền** (ví dụ "Khách thiếu, hẹn bù"). Muốn đi nhanh thì bấm **Dùng đúng bill**.
4. Bấm **Xác nhận thanh toán & đóng phiên**.

- **Nói:** "Khách báo đã chuyển chỉ để tham khảo, không tự chốt. Chỉ chủ quán hoặc nhân viên mới được xác nhận. Thiếu hay thừa đều bắt buộc ghi lý do."
- **Thấy:** khách chuyển sang màn hình **Thanh toán thành công**; bàn trong trang **Bàn** trở lại trống; đơn qua tab **Lịch sử**.
- **VietQR thủ công (nếu còn thời gian):** chọn **VietQR** → bấm **Tạo mã QR VietQR** → khách bấm **Tôi đã chuyển khoản** → bàn vẫn chưa trống → phục vụ bấm **Xác nhận chuyển khoản & đóng phiên**. Câu chốt: "Khách báo chuyển không làm đóng phiên."

## Chặng 6 — Chủ quán nhìn lại (F10, F09)

**Ai làm:** Owner · **Ở đâu:** **Tổng quan**, **Ca thu ngân**, **Đối soát giao dịch**

1. Mở **Tổng quan**: thẻ **Doanh thu thực nhận** tăng đúng số vừa thu. Nếu thu thiếu, mục **Thu thiếu** trong **Đối soát thanh toán** tăng 1. Có thể chỉ thêm **Món được gọi nhiều**.
2. Nếu đã mở ca: mở **Ca thu ngân** → thẻ **Ca thu ngân đang mở** → bấm **Chốt ca** → nhập **Tiền mặt kiểm đếm cuối ca** (cố tình lệch để thấy **Cần nhập lý do**, hoặc bấm **Dùng tiền mặt dự kiến**) → bấm **Xác nhận chốt ca**.
3. Mở **Đối soát giao dịch** → tab **Sổ giao dịch** để xem khoản thu vừa xác nhận trong sổ hợp nhất; tab **Cần xử lý** là nơi xử lý giao dịch SePay bất thường (`REVIEW`, nếu có).

- **Nói:** "Báo cáo ngày tính theo giờ Việt Nam và chỉ tính khoản đã xác nhận một lần. Ca thu ngân là bản chốt riêng; Đối soát giao dịch là sổ hợp nhất của chủ quán."
- **Thấy:** số khớp giữa **Tổng quan**, **Ca thu ngân** và **Đối soát giao dịch** khi thu đúng bill.

## Nếu thầy hỏi thêm

- **Chuyển bàn:** **Bàn** → mở bàn đang có khách → **Chuyển bàn** → chọn bàn trống → **Xác nhận chuyển bàn**.
- **Quản lý thực đơn (F01):** **Món ăn** (`/manage/dishes`) → sửa món hoặc đổi trạng thái `SOLD_OUT` / `HIDDEN`; món đã đặt vẫn giữ giá cũ.
- **Phân quyền và tài khoản (F03):** **Tài khoản** (`/manage/accounts`), **Cài đặt → Nhận tiền** (`/manage/settings`). Chỉ Owner quản lý **Tài khoản**, **Đối soát giao dịch** và được ẩn món; Bếp không thấy dữ liệu tiền.
- **SePay tự động (F08):** giải thích bằng sơ đồ trong [Luồng nghiệp vụ](domain/use-cases-core-flows.md) (`UC-09`); không cần chuyển khoản thật tại buổi trình diễn. Trạng thái kiểm chứng và các điều cần lưu ý nằm ở [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md).

## Cứu hộ nhanh

- **Không thấy món bên Bếp:** kiểm tra đúng cửa sổ Bếp của Quán B → tải lại trang.
- **Không thấy nút Thanh toán:** kiểm tra đang ở tab **Đang phục vụ**; hoặc mở **Bàn** → mở bàn → **Thanh toán & đóng phiên**.
- **Quên mở ca:** cứ trình diễn **Tổng quan** bình thường; nói "Ca thu ngân là nghiệp vụ vận hành bổ sung, không ảnh hưởng báo cáo ngày."
- **Giao diện cập nhật chậm:** tải lại trang; dữ liệu đã lưu trên máy chủ, không mất.

## Authority và nguồn đối chiếu

Nhãn nút, tên mục và luồng thao tác được đối chiếu từ mã nguồn giao diện ngày 21/12/2026: `apps/web/src/app/guest/menu`, `apps/web/src/app/guest/orders`, `apps/web/src/app/(public)/t/[token]`, `apps/web/src/app/manage/{orders,kitchen,tables,cashier-shifts,dashboard,payment-reviews,dishes,accounts,settings}`; nhãn menu tại `apps/web/src/constants/menu-items.ts`; trạng thái món tại `apps/web/src/constants/order-item-status.ts`. Quy tắc nghiệp vụ và phạm vi xem [Luồng nghiệp vụ](domain/use-cases-core-flows.md), [Danh mục tính năng](reference-feature-catalog.md) và [Màn hình và luồng trình diễn](reference-frontend-pages.md).
