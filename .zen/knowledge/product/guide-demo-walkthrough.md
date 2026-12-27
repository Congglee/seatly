---
title: Hướng dẫn thao tác trình diễn Seatly từng bước
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Hướng dẫn thao tác trình diễn Seatly từng bước

> TL;DR: Đi theo một bàn qua 6 chặng: khách 1 gọi đợt 1 → khách 2 gọi đợt 2 → bếp xử lý → giao món và xử lý yêu cầu → thu tiền, đóng phiên → chủ quán xem báo cáo, ca thu ngân và đối soát. Mỗi chặng ghi rõ ai làm, bấm gì, nói gì và thấy gì; ảnh minh họa đánh dấu đỏ vị trí và thao tác tương ứng.

## Mục đích và cách dùng

Tài liệu này là bản thao tác chi tiết cho [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md) (10 luồng F01–F10, nhóm chức năng và mức ưu tiên). Quy tắc nghiệp vụ đầy đủ nằm ở [Danh mục tính năng](reference-feature-catalog.md), [Màn hình và luồng trình diễn](reference-frontend-pages.md) và [Luồng nghiệp vụ](../domain/use-cases-core-flows.md).

Nhãn giao diện trong tài liệu đã được đối chiếu lại theo mã nguồn ngày 26/12/2026 (`apps/web/src/app`) sau đợt làm mới UI/UX (PR #38) và các thay đổi quản lý tài khoản/ca thu ngân. Ảnh minh họa được chụp từ ứng dụng local cùng ngày với dữ liệu **Quán B - Demo**; khung/mũi tên đỏ kèm số là thao tác cần làm, nhãn không số là thông tin bổ trợ. Ảnh tổng quan nằm ở mục **Screenshots** của [README](../../../README.md#screenshots); ảnh từng bước nằm trong `.zen/shared/assets/screenshots/guide/`.

## Trước khi vào phòng

Bảng dưới cho biết mỗi cửa sổ đăng nhập bằng tài khoản nào và mở sẵn trang nào.

| Cửa sổ           | Đăng nhập                 | Mở sẵn                              |
| ---------------- | ------------------------- | ----------------------------------- |
| Owner            | `owner.b@seatly.local`    | **Tổng quan** (`/manage/dashboard`) |
| Phục vụ          | `employee.b@seatly.local` | **Đơn hàng** (`/manage/orders`)     |
| Bếp              | `kitchen.b@seatly.local`  | **Bếp** (`/manage/kitchen`)         |
| Khách 1, Khách 2 | Không cần đăng nhập       | 2 cửa sổ ẩn danh / 2 điện thoại     |

Thực hiện lần lượt:

1. Mở `/login`, nhập **email** nhân viên theo bảng và **mật khẩu** (`SEED_STAFF_PASSWORD` trong `apps/api/.env`).
2. Bấm **Đăng nhập**.
   ![Đăng nhập bằng tài khoản quán cấp](../../shared/assets/screenshots/guide/prep-01-login.png)
3. Ở **Tổng quan**, ghi lại **Doanh thu thực nhận** hôm nay để cuối buổi so sánh.
   ![Ghi lại doanh thu thực nhận ban đầu](../../shared/assets/screenshots/guide/prep-02-dashboard-baseline.png)
4. Vào **Bàn** → bấm biểu tượng **Cấu hình & mã QR** của bàn trống (ví dụ **Bàn 3**).
   ![Mở cấu hình và mã QR của bàn](../../shared/assets/screenshots/guide/prep-03-table-qr-button.png)
5. Trong mục **Mã QR gọi món**, bấm **Sao chép URL gọi món** (hoặc mở URL trong tab mới). Dùng URL này cho 2 cửa sổ ẩn danh/2 điện thoại; nếu quét bằng điện thoại thật, kiểm tra link mở được từ điện thoại.
   ![Sao chép URL gọi món của bàn](../../shared/assets/screenshots/guide/prep-04-copy-qr-url.png)
6. Nếu trình diễn **Ca thu ngân**: vào **Ca thu ngân** → nhập **Tiền mặt đầu ca** (ví dụ `500000`).
7. Bấm **Mở ca thu ngân** trước khi khách thanh toán.
   ![Nhập tiền mặt đầu ca và mở ca thu ngân](../../shared/assets/screenshots/guide/prep-05-cashier-shift.png)

- Dùng tài khoản của **Quán B - Demo** (10 bàn). Mật khẩu nhân viên là giá trị `SEED_STAFF_PASSWORD` trong `apps/api/.env`.
- Nếu dữ liệu cũ còn bẩn, chạy `pnpm --filter @seatly/api db:reset-demo` (chỉ reset 3 quán mẫu A/B/C; xem [data-constraints](../domain/data-constraints.md)).

## Chặng 1 — Khách vào bàn và gọi đợt 1 (F02, F04)

**Ai làm:** Khách 1 · **Ở đâu:** link QR bàn trống, `/guest/menu`

1. Quét mã QR của bàn trống (hoặc mở link `/t/<token>`).
2. Nhập **Tên hiển thị của bàn (tuỳ chọn)** → bấm **Vào bàn**.
   ![Mở link QR, nhập tên hiển thị và bấm Vào bàn](../../shared/assets/screenshots/guide/stage-1-01-open-table.png)
3. Ở trang **Thực đơn**: chọn món, bấm dấu **+**, chọn tùy chọn nếu có → bấm **Xem giỏ & gửi món**.
   ![Chọn món, tùy chọn, bấm dấu cộng rồi mở giỏ](../../shared/assets/screenshots/guide/stage-1-02-menu-add.png)
4. Thêm ghi chú cho bếp nếu muốn → bấm **Gửi món**.
   ![Thêm ghi chú cho bếp và bấm Gửi món](../../shared/assets/screenshots/guide/stage-1-03-cart-send.png)

- **Nói:** "Khách không cần tài khoản. Mỗi lần gửi là một đợt mới, bếp nhận được ngay."
- **Thấy:** **Đơn của bạn** hiện đợt 1, món ở trạng thái "Chờ bếp nhận". Bên **Bếp** món xuất hiện ngay.

## Chặng 2 — Khách 2 vào chung bàn và gọi thêm (F02, F04)

**Ai làm:** Khách 2 · **Ở đâu:** link QR bàn đó

1. Quét đúng mã QR đó.
2. Màn hình báo bàn đang có phiên → bấm **Tham gia phiên**.
   ![Mở đúng link QR và bấm Tham gia phiên](../../shared/assets/screenshots/guide/stage-2-01-join-session.png)
3. Chọn 1 món khác → bấm **Xem giỏ & gửi món** → bấm **Gửi món**.
   ![Chọn món khác và mở giỏ](../../shared/assets/screenshots/guide/stage-2-02-second-round-menu.png)
   ![Bấm Gửi món để tạo đợt 2](../../shared/assets/screenshots/guide/stage-2-03-second-round-send.png)

- **Nói:** "Quét sau vẫn vào phiên đang mở của bàn; khách tự chọn tab/nhóm của mình hoặc tạo nhóm mới, mỗi nhóm có hóa đơn riêng. Phiên chỉ đóng khi mọi nhóm đã thanh toán hoặc ghi nhận bỏ về."
- **Thấy:** cả 2 điện thoại đều thấy 2 đợt trong **Đơn của bạn**; bên **Bếp** có đủ 2 đợt.

## Chặng 3 — Bếp xử lý món (F05)

**Ai làm:** Bếp · **Ở đâu:** **Bếp** (`/manage/kitchen`)

1. Tìm thẻ món của bàn → bấm **Nhận món** → bấm **Bắt đầu làm**.
   ![Bấm Nhận món trên thẻ món](../../shared/assets/screenshots/guide/stage-3-01-kitchen-accept.png)
   ![Bấm Bắt đầu làm để chế biến](../../shared/assets/screenshots/guide/stage-3-02-start-cooking.png)
2. Chọn 1 món để minh họa hết hàng → bấm **Từ chối** → nhập lý do (ví dụ "Hết nguyên liệu") → bấm **Từ chối món**.
   ![Nhập lý do và từ chối món](../../shared/assets/screenshots/guide/stage-3-03-reject-dish.png)
3. Với các món còn lại: bấm **Báo xong**.
   ![Bấm Báo xong cho các món còn lại](../../shared/assets/screenshots/guide/stage-3-04-mark-ready.png)

- **Chỉ tay nhanh:** món giống nhau được gom nhóm; thẻ **Hiệu suất bếp hôm nay**. Banner **Quán đang đông** chỉ hiện khi từ 20 phần chưa xong hoặc có món chờ quá 15 phút, không thấy cũng bình thường.
- **Nói:** "Bếp chỉ báo món xong. Món xong chưa tính là đã giao."
- **Thấy:** khách thấy trạng thái món đổi realtime: "Đang chế biến" → "Bếp đã xong". Món bị từ chối không còn trong bill.

## Chặng 4 — Giao món và xử lý yêu cầu (F06)

**Ai làm:** Khách + Phục vụ · **Ở đâu:** `/guest/orders`, **Đơn hàng** (`/manage/orders`)

1. Khách: trong **Đơn của bạn** → mục **Hỗ trợ tại bàn** → bấm **Gọi nhân viên** (có thể bấm thêm **Yêu cầu thanh toán**).
   ![Gọi nhân viên hoặc yêu cầu thanh toán](../../shared/assets/screenshots/guide/stage-4-01-guest-request.png)
2. Phục vụ: ở **Đơn hàng**, khu **Yêu cầu từ khách** → bấm **Nhận** → bấm **Hoàn tất**.
   ![Nhận và hoàn tất yêu cầu từ khách](../../shared/assets/screenshots/guide/stage-4-02-service-request.png)
3. Cũng ở **Đơn hàng**: món nào có nút **Xác nhận đã giao** → bấm lần lượt cho hết món. Muốn minh họa cảnh báo món chưa giao khi thanh toán thì để lại 1 món chưa bấm.
   ![Xác nhận đã giao món cho bàn](../../shared/assets/screenshots/guide/stage-4-03-confirm-delivery.png)

- **Nói:** "Yêu cầu tính tiền mới chỉ là báo, chưa phải đã thu tiền. Món ở trạng thái Bếp đã xong chưa tính là đã giao; nhân viên xác nhận xong mới thành Đã giao."
- **Thấy:** khách thấy yêu cầu được xử lý; món chuyển "Đã giao"; bên **Bếp** không còn món trong hàng đợi.

## Chặng 5 — Thu tiền và đóng phiên (F07)

**Ai làm:** Phục vụ · **Ở đâu:** **Đơn hàng** hoặc **Bàn**

1. Ở **Đơn hàng**, trên thẻ của bàn → bấm **Thanh toán**. Hoặc vào **Bàn** → **Xem phiên** → **Thanh toán & đóng phiên**.
   ![Mở thanh toán từ thẻ bàn](../../shared/assets/screenshots/guide/stage-5-01-payment-button.png)
2. Trong hộp thoại **Thanh toán & đóng phiên** → chọn **Tiền mặt**.
   ![Chọn phương thức Tiền mặt hoặc VietQR](../../shared/assets/screenshots/guide/stage-5-02-checkout-cash.png)
3. Ở ô **Số tiền thực nhận**: nhập thiếu một chút (ví dụ thiếu 10.000 ₫) → hiện **Cần nhập lý do** → nhập **Lý do chênh lệch thiếu tiền** (ví dụ "Khách thiếu, hẹn bù"). Muốn đi nhanh thì bấm **Đã kiểm tra, nhận đủ**.
   ![Nhập số thực nhận thiếu và lý do chênh lệch](../../shared/assets/screenshots/guide/stage-5-03-underpaid-reason.png)
4. Bấm **Xác nhận thanh toán & đóng phiên**.
   ![Bấm xác nhận thanh toán và đóng phiên](../../shared/assets/screenshots/guide/stage-5-04-confirm-payment.png)
   ![Khách thấy xác nhận thanh toán thành công](../../shared/assets/screenshots/guide/stage-5-05-guest-payment-success.png)

- **Nói:** "Khách báo đã chuyển chỉ để tham khảo, không tự chốt. Chỉ chủ quán hoặc nhân viên mới được xác nhận. Thiếu hay thừa đều bắt buộc ghi lý do."
- **Thấy:** khách chuyển sang màn hình **Thanh toán thành công**; bàn trong trang **Bàn** trở lại trống; đơn qua tab **Lịch sử**.
- **VietQR thủ công (nếu còn thời gian):** Chọn **VietQR** → bấm **Tạo mã QR VietQR**; khách quét mã trên `/guest/orders` rồi bấm **Tôi đã chuyển khoản**; phục vụ đối chiếu ứng dụng ngân hàng rồi bấm **Xác nhận chuyển khoản & đóng phiên**. Bàn vẫn chưa trống cho tới khi xác nhận; câu chốt: "Khách báo chuyển không làm đóng phiên."
  ![Chọn VietQR và tạo mã QR](../../shared/assets/screenshots/guide/stage-5-06-vietqr-create.png)
  ![Khách quét mã và báo đã chuyển khoản](../../shared/assets/screenshots/guide/stage-5-07-guest-vietqr.png)
  ![Phục vụ xác nhận chuyển khoản và đóng phiên](../../shared/assets/screenshots/guide/stage-5-08-staff-confirm-vietqr.png)

## Chặng 6 — Chủ quán nhìn lại (F10, F09)

**Ai làm:** Owner · **Ở đâu:** **Tổng quan**, **Ca thu ngân**, **Đối soát giao dịch**

1. Mở **Tổng quan**: thẻ **Doanh thu thực nhận** tăng đúng số vừa thu. Nếu thu thiếu, mục **Thu thiếu** trong **Đối soát thanh toán** tăng 1. Có thể chỉ thêm **Món được gọi nhiều**.
   ![Doanh thu thực nhận tăng sau khi thanh toán](../../shared/assets/screenshots/guide/stage-6-01-dashboard-updated.png)
2. Nếu đã mở ca: mở **Ca thu ngân** → thẻ **Ca thu ngân đang mở** → bấm **Chốt ca** → nhập **Tiền mặt kiểm đếm cuối ca** (cố tình lệch để thấy ô lý do bắt buộc, hoặc bấm **Dùng tiền mặt dự kiến**) → bấm **Xác nhận chốt ca**.
   ![Chốt ca thu ngân và nhập lý do chênh lệch](../../shared/assets/screenshots/guide/stage-6-02-close-cashier-shift.png)
3. Mở **Đối soát giao dịch** → tab **Sổ giao dịch** để xem khoản thu vừa xác nhận trong sổ hợp nhất; tab **Cần xử lý** là nơi xử lý giao dịch SePay bất thường (`REVIEW`, nếu có).
   ![Tab Sổ giao dịch và Cần xử lý trong Đối soát giao dịch](../../shared/assets/screenshots/guide/stage-6-03-reconciliation-ledger.png)

- **Nói:** "Báo cáo ngày tính theo giờ Việt Nam và chỉ tính khoản đã xác nhận một lần. Ca thu ngân là bản chốt riêng; Đối soát giao dịch là sổ hợp nhất của chủ quán."
- **Thấy:** số khớp giữa **Tổng quan**, **Ca thu ngân** và **Đối soát giao dịch** khi thu đúng bill.

## Câu hỏi mở rộng thường gặp

- **Chuyển bàn:** **Bàn** → **Xem phiên** ở bàn đang có khách → **Chuyển bàn** → chọn **Bàn đích** đang trống → **Xác nhận chuyển bàn**.
  ![Chuyển phiên sang bàn đang trống](../../shared/assets/screenshots/guide/extra-move-table.png)
- **Quản lý thực đơn (F01):** **Món ăn** (`/manage/dishes`) → bấm **Thêm món** hoặc menu **⋯** trên món để **Chỉnh sửa món**, **Đánh dấu tạm hết**, **Ẩn món**; món đã đặt vẫn giữ giá cũ.
  ![Quản lý món ăn và trạng thái món](../../shared/assets/screenshots/guide/extra-menu-management.png)
- **Phân quyền và tài khoản (F03):** **Tài khoản** (`/manage/accounts`), **Cài đặt → Nhận tiền** (`/manage/settings`). Chỉ Owner quản lý **Tài khoản**, **Đối soát giao dịch** và được ẩn món; Bếp không thấy dữ liệu tiền.
  ![Quản lý tài khoản nhân viên](../../shared/assets/screenshots/guide/extra-accounts.png)
- **SePay tự động (F08):** giải thích bằng sơ đồ trong [Luồng nghiệp vụ](../domain/use-cases-core-flows.md) (`UC-09`); không cần chuyển khoản thật tại buổi trình diễn. Trạng thái kiểm chứng và các điều cần lưu ý nằm ở [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md).

## Cứu hộ nhanh

- **Không thấy món bên Bếp:** kiểm tra đúng cửa sổ Bếp của Quán B → tải lại trang.
- **Không thấy nút Thanh toán:** kiểm tra đang ở tab **Đang phục vụ**; hoặc mở **Bàn** → **Xem phiên** → **Thanh toán & đóng phiên**.
- **Quên mở ca:** cứ trình diễn **Tổng quan** bình thường; nói "Ca thu ngân là nghiệp vụ vận hành bổ sung, không ảnh hưởng báo cáo ngày."
- **Giao diện cập nhật chậm:** tải lại trang; dữ liệu đã lưu trên máy chủ, không mất.

## Authority và nguồn đối chiếu

Nhãn nút, tên mục và luồng thao tác được đối chiếu từ mã nguồn giao diện ngày 26/12/2026: `apps/web/src/app/guest/menu`, `apps/web/src/app/guest/orders`, `apps/web/src/app/(public)/t/[token]`, `apps/web/src/app/manage/{orders,kitchen,tables,cashier-shifts,dashboard,payment-reviews,dishes,accounts,settings}`; nhãn menu tại `apps/web/src/constants/menu-items.ts`; trạng thái món tại `apps/web/src/constants/order-item-status.ts`. Ảnh minh họa trong `.zen/shared/assets/screenshots/guide/` được chụp trực tiếp từ ứng dụng local với dữ liệu Quán B - Demo. Quy tắc nghiệp vụ và phạm vi xem [Luồng nghiệp vụ](../domain/use-cases-core-flows.md), [Danh mục tính năng](reference-feature-catalog.md) và [Màn hình và luồng trình diễn](reference-frontend-pages.md).
