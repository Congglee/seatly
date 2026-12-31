---
title: Hướng dẫn thao tác trình diễn Seatly từng bước
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2026-12-27
---

# Hướng dẫn thao tác trình diễn Seatly từng bước

> TL;DR: Đi theo một bàn qua 6 chặng: khách 1 mở bàn và gọi đợt 1 → khách 2 chọn/tạo tab riêng và gọi thêm → bếp xử lý → giao món và xử lý yêu cầu → thu tiền theo từng tab, đóng phiên khi tab cuối đóng → chủ quán xem báo cáo, ca thu ngân và đối soát. Mỗi chặng ghi rõ ai làm, bấm gì, nói gì và thấy gì; ảnh minh họa đánh dấu đỏ vị trí và thao tác tương ứng.

## Mục đích và cách dùng

Tài liệu này là bản thao tác chi tiết cho [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md) (10 luồng F01–F10, nhóm chức năng và mức ưu tiên). Quy tắc nghiệp vụ đầy đủ nằm ở [Danh mục tính năng](reference-feature-catalog.md), [Màn hình và luồng trình diễn](reference-frontend-pages.md) và [Luồng nghiệp vụ](../domain/use-cases-core-flows.md).

Nhãn giao diện trong tài liệu đã được đối chiếu lại theo mã nguồn và ứng dụng local ngày 27/12/2026 (`apps/web/src/app`), bao gồm đợt nhiều tab thanh toán (`D-047`) và bảng Đơn hàng/Bếp gom theo bàn → nhóm thanh toán → món cùng bulk actions. Ảnh minh họa trong `.zen/shared/assets/screenshots/guide/` được chụp từ ứng dụng local ngày 27/12/2026 với dữ liệu **Quán B - Demo** trên **Bàn 3** theo luồng hai nhóm thanh toán (`Nhóm 1` trả tiền mặt, `Nhóm 2` trả VietQR); khung/mũi tên đỏ kèm số là thao tác cần làm, nhãn không số là thông tin bổ trợ. Ảnh tổng quan nằm ở mục **Screenshots** của [README](../../../README.md#screenshots).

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
   ![Nhập Tiền mặt đầu ca và bấm Mở ca thu ngân](../../shared/assets/screenshots/guide/prep-05-cashier-shift.png)

- Dùng tài khoản của **Quán B - Demo** (10 bàn). Mật khẩu nhân viên là giá trị `SEED_STAFF_PASSWORD` trong `apps/api/.env`.
- Nếu dữ liệu cũ còn bẩn, chạy `pnpm --filter @seatly/api db:reset-sample` (chỉ reset 3 quán mẫu A/B/C; xem [data-constraints](../domain/data-constraints.md)).

## Chặng 1 — Khách vào bàn và gọi đợt 1 (F02, F04)

**Ai làm:** Khách 1 · **Ở đâu:** link QR bàn trống, `/guest/menu`

1. Quét mã QR của bàn trống (hoặc mở link `/t/<token>`).
2. Nhập **Tên nhóm (tuỳ chọn)** (để trống sẽ mặc định `Nhóm 1`) → bấm **Vào bàn**.
   ![Mở link QR, nhập tên nhóm và bấm Vào bàn](../../shared/assets/screenshots/guide/stage-1-01-open-table.png)
3. Ở trang **Thực đơn** (header hiển thị `Bàn 3 · Nhóm 1`): chọn món, bấm dấu **+**, chọn tùy chọn nếu có → bấm **Xem giỏ & gửi món**.
   ![Chọn món, tùy chọn, bấm dấu cộng rồi mở giỏ](../../shared/assets/screenshots/guide/stage-1-02-menu-add.png)
4. Thêm ghi chú cho bếp nếu muốn → bấm **Gửi món**.
   ![Thêm ghi chú cho bếp và bấm Gửi món](../../shared/assets/screenshots/guide/stage-1-03-cart-send.png)

- **Nói:** "Khách không cần tài khoản. Mỗi nhóm có một tab thanh toán riêng; mỗi lần gửi là một đợt mới và bếp nhận được ngay kèm tên bàn, tên nhóm."
- **Thấy:** **Đơn của nhóm** hiện đợt 1, món ở trạng thái "Chờ bếp nhận". Bên **Bếp** món xuất hiện trong thẻ `Bàn 3 · Nhóm 1`.

## Chặng 2 — Khách 2 vào chung bàn, chọn hoặc tạo tab và gọi thêm (F02, F04)

**Ai làm:** Khách 2 · **Ở đâu:** link QR bàn đó

1. Quét đúng mã QR đó.
2. Màn hình hiển thị **Chọn nhóm của bạn** (các nhóm đang mở, chỉ nhãn) cùng mục **Hoặc tạo nhóm mới**:
   - Bấm **Nhóm 1** để khách 2 gọi chung tab/hóa đơn với Khách 1; hoặc
   - Nhập **Tên nhóm (tuỳ chọn)** (ví dụ `Nhóm 2`; để trống hệ thống tự đánh số nhóm tiếp theo) → bấm **Tạo nhóm mới** để có tab và hóa đơn riêng. Kịch bản trình diễn trong tài liệu dùng cách này để minh họa hai tab thanh toán.
     ![Mở đúng link QR, chọn nhóm hoặc tạo nhóm mới](../../shared/assets/screenshots/guide/stage-2-01-join-session.png)
3. Với **Nhóm 2**, chọn vài món khác (ví dụ Cơm gà ít cơm, Trà đá, Bánh xèo) → bấm **Xem giỏ & gửi món** → bấm **Gửi món** để gửi đợt món đầu tiên của nhóm.
   ![Chọn món khác và mở giỏ](../../shared/assets/screenshots/guide/stage-2-02-second-round-menu.png)
   ![Bấm Gửi món để gửi đợt món đầu tiên của Nhóm 2](../../shared/assets/screenshots/guide/stage-2-03-second-round-send.png)

- **Nói:** "Quét sau vẫn vào phiên đang mở của bàn; khách tự chọn tab/nhóm của mình hoặc tạo nhóm mới, mỗi nhóm có hóa đơn riêng. Phiên chỉ đóng khi mọi nhóm đã thanh toán hoặc ghi nhận bỏ về."
- **Thấy:** nếu Khách 2 chọn **Nhóm 1**, cả 2 điện thoại cùng thấy các đợt trong **Đơn của nhóm**. Nếu Khách 2 tạo **Nhóm 2**, mỗi điện thoại chỉ thấy đơn của tab mình; bên **Bếp** vẫn thấy đủ món của cả hai thẻ `Bàn 3 · Nhóm 1` và `Bàn 3 · Nhóm 2`.

## Chặng 3 — Bếp xử lý món (F05)

**Ai làm:** Bếp · **Ở đâu:** **Bếp** (`/manage/kitchen`)

1. Tìm thẻ `Bàn 3 · Nhóm 1` (hoặc `Nhóm 2`) → bấm **Nhận món** hoặc bulk action **Nhận tất cả (n)**; sau đó bấm **Bắt đầu làm** hoặc **Bắt đầu tất cả (n)**. Nếu định minh họa từ chối món, chưa bấm **Bắt đầu làm** cho món đó.
   ![Bấm Nhận tất cả (4) hoặc Nhận món](../../shared/assets/screenshots/guide/stage-3-01-kitchen-accept.png)
   ![Bấm Bắt đầu làm hoặc Bắt đầu tất cả (3)](../../shared/assets/screenshots/guide/stage-3-02-start-cooking.png)
2. Chọn 1 món chưa bắt đầu chế biến để minh họa hết hàng (ví dụ Chả giò) → mở menu **⋮** của món → bấm **Từ chối món** → nhập lý do (ví dụ "Hết nguyên liệu") → bấm **Từ chối món** trong hộp thoại xác nhận. Bếp chỉ từ chối được khi món chưa bắt đầu chế biến.
   ![Nhập lý do và bấm Từ chối món](../../shared/assets/screenshots/guide/stage-3-03-reject-dish.png)
3. Với các món còn lại: bấm **Báo xong** hoặc **Báo xong tất cả (n)** ở đầu nhóm.
   ![Bấm Báo xong tất cả (3) cho các món còn lại](../../shared/assets/screenshots/guide/stage-3-04-mark-ready.png)

- **Chỉ tay nhanh:** bảng bếp gom theo bàn → nhóm thanh toán (`Bàn · Nhóm`); mục chuẩn bị gom các món giống nhau để tham khảo; thẻ **Hiệu suất bếp hôm nay**. Banner **Quán đang đông** chỉ hiện khi từ 20 phần chưa xong hoặc có món chờ quá 15 phút, không thấy cũng bình thường.
- **Nói:** "Bếp chỉ báo món xong. Món xong chưa tính là đã giao."
- **Thấy:** khách thấy trạng thái món đổi realtime: "Đang chế biến" → "Bếp đã xong". Món bị từ chối không còn trong bill của tab đó.

## Chặng 4 — Giao món và xử lý yêu cầu (F06)

**Ai làm:** Khách + Phục vụ · **Ở đâu:** `/guest/orders`, **Đơn hàng** (`/manage/orders`)

1. Khách: trong **Đơn của nhóm** → mục **Hỗ trợ tại bàn** → bấm **Gọi nhân viên** (áp dụng cho cả bàn) và/hoặc **Yêu cầu thanh toán** (áp dụng cho tab của nhóm).
   ![Gọi nhân viên hoặc yêu cầu thanh toán](../../shared/assets/screenshots/guide/stage-4-01-guest-request.png)
2. Phục vụ: ở **Đơn hàng**, khu **Yêu cầu từ khách** → bấm **Nhận** → bấm **Hoàn tất** (yêu cầu gọi nhân viên hiển thị theo bàn, yêu cầu thanh toán theo nhóm).
   ![Nhận và hoàn tất yêu cầu từ khách](../../shared/assets/screenshots/guide/stage-4-02-service-request.png)
3. Cũng ở **Đơn hàng**: mở nhóm thanh toán tương ứng; món nào đã `READY` có nút **Giao món** → bấm lần lượt hoặc chọn các món rồi dùng **Xác nhận đã giao (n)** ở thanh chọn nhiều, hoặc bấm **Giao xong (n)** ở đầu nhóm. Muốn minh họa cảnh báo món chưa giao khi thanh toán thì để lại 1 món chưa bấm.
   ![Chọn món đã xong và bấm Xác nhận đã giao](../../shared/assets/screenshots/guide/stage-4-03-confirm-delivery.png)

- **Nói:** "Yêu cầu tính tiền mới chỉ là báo cho tab đó, chưa phải đã thu tiền. Món ở trạng thái Bếp đã xong chưa tính là đã giao; nhân viên xác nhận xong mới thành Đã giao."
- **Thấy:** khách thấy yêu cầu được xử lý; món chuyển "Đã giao"; bên **Bếp** không còn món trong hàng đợi.

## Chặng 5 — Thu tiền và đóng nhóm/phiên (F07)

**Ai làm:** Phục vụ · **Ở đâu:** **Đơn hàng** hoặc **Bàn**

1. Ở **Đơn hàng**, trong card bàn → nhóm thanh toán cần thu → bấm **Thanh toán**. Hoặc vào **Bàn** → mở phiên → bấm **Thanh toán** ở nhóm muốn thu.
   ![Bấm Thanh toán ở nhóm thanh toán cần thu](../../shared/assets/screenshots/guide/stage-5-01-payment-button.png)
2. Trong hộp thoại **Thanh toán & đóng nhóm** → chọn **Tiền mặt**.
   ![Chọn phương thức Tiền mặt hoặc VietQR](../../shared/assets/screenshots/guide/stage-5-02-checkout-cash.png)
3. Ở ô **Số tiền thực nhận**: nhập thiếu một chút (ví dụ hóa đơn 130.000 ₫, nhập `120000` để thiếu 10.000 ₫) → hiện **Thực nhận thiếu** và **Cần nhập lý do** → nhập **Lý do chênh lệch thiếu tiền** (ví dụ "Khách thiếu, hẹn bù"). Muốn đi nhanh thì bấm **Đã kiểm tra, nhận đủ**.
   ![Nhập số thực nhận thiếu và lý do chênh lệch](../../shared/assets/screenshots/guide/stage-5-03-underpaid-reason.png)
4. Bấm **Xác nhận thanh toán & đóng nhóm**.
   ![Bấm Xác nhận thanh toán & đóng nhóm](../../shared/assets/screenshots/guide/stage-5-04-confirm-payment.png)
   ![Khách thấy nhóm đã thanh toán và đóng](../../shared/assets/screenshots/guide/stage-5-05-guest-payment-success.png)

- **Nói:** "Khách báo đã chuyển chỉ để tham khảo, không tự chốt. Chỉ chủ quán hoặc nhân viên mới được xác nhận. Thiếu hay thừa đều bắt buộc ghi lý do. Mỗi nhóm thanh toán riêng; phiên chỉ đóng khi tab cuối đóng."
- **Thấy:** khách của nhóm chuyển sang màn hình **Thanh toán thành công** ("Cảm ơn bạn! {tên nhóm} tại {bàn} đã được thanh toán và đóng"); tab đó đóng ngay. Bàn chỉ trở lại trống khi không còn nhóm nào mở; đơn của tab đóng qua **Lịch sử**.
- **VietQR thủ công (nếu còn thời gian):** Chọn **VietQR** → bấm **Tạo mã QR VietQR**; khách quét mã trên `/guest/orders` rồi bấm **Tôi đã chuyển khoản**; phục vụ đối chiếu ứng dụng ngân hàng, nhập **Số tiền thực nhận** (có thể bấm **Đã kiểm tra, nhận đủ**) rồi bấm **Xác nhận chuyển khoản & đóng nhóm**. Tab vẫn chưa đóng cho tới khi xác nhận; câu chốt: "Khách báo chuyển không làm đóng nhóm."
  ![Chọn VietQR và bấm Tạo mã QR VietQR](../../shared/assets/screenshots/guide/stage-5-06-vietqr-create.png)
  ![Khách quét mã VietQR rồi bấm Tôi đã chuyển khoản](../../shared/assets/screenshots/guide/stage-5-07-guest-vietqr.png)
  ![Đối chiếu và bấm Xác nhận chuyển khoản & đóng nhóm](../../shared/assets/screenshots/guide/stage-5-08-staff-confirm-vietqr.png)

## Chặng 6 — Chủ quán nhìn lại (F10, F09)

**Ai làm:** Owner · **Ở đâu:** **Tổng quan**, **Ca thu ngân**, **Đối soát giao dịch**

1. Mở **Tổng quan**: thẻ **Doanh thu thực nhận** tăng đúng số vừa thu; thẻ doanh thu hiển thị **lượt thanh toán (nhóm)** (mỗi tab đã trả tính một lượt), còn **Phiên đã đóng/đang mở** vẫn tính theo phiên bàn. Nếu thu thiếu, mục **Thu thiếu** trong **Đối soát thanh toán** tăng 1; nếu bỏ về, mục **Nhóm bỏ về chưa thu** tăng theo tab. Có thể chỉ thêm **Món được gọi nhiều**.
   ![Doanh thu thực nhận tăng lên sau khi thanh toán](../../shared/assets/screenshots/guide/stage-6-01-dashboard-updated.png)
2. Nếu đã mở ca: mở **Ca thu ngân** → thẻ **Ca thu ngân đang mở** → bấm **Chốt ca** → nhập **Tiền mặt kiểm đếm cuối ca** (cố tình lệch để thấy ô lý do bắt buộc, hoặc bấm **Dùng tiền mặt dự kiến**) → bấm **Xác nhận chốt ca**.
   ![Chốt ca thu ngân và nhập lý do chênh lệch](../../shared/assets/screenshots/guide/stage-6-02-close-cashier-shift.png)
3. Mở **Đối soát giao dịch** → tab **Sổ giao dịch** để xem khoản thu vừa xác nhận trong sổ hợp nhất; tab **Cần xử lý** là nơi xử lý giao dịch SePay bất thường (`REVIEW`, nếu có).
   ![Tab Sổ giao dịch và Cần xử lý trong Đối soát giao dịch](../../shared/assets/screenshots/guide/stage-6-03-reconciliation-ledger.png)

- **Nói:** "Báo cáo ngày tính theo giờ Việt Nam và chỉ tính khoản đã xác nhận một lần. Mỗi tab đã trả là một lượt thanh toán; phiên chỉ giảm khi tab cuối đóng. Ca thu ngân là bản chốt riêng; Đối soát giao dịch là sổ hợp nhất của chủ quán."
- **Thấy:** số khớp giữa **Tổng quan**, **Ca thu ngân** và **Đối soát giao dịch** khi thu đúng bill; sổ giao dịch hiển thị nhãn nhóm/tab tương ứng.

## Câu hỏi mở rộng thường gặp

- **Chuyển bàn:** **Bàn** → mở phiên ở bàn đang có khách → **Chuyển bàn** → chọn **Bàn đích** đang trống (ví dụ Bàn 4) → **Xác nhận chuyển bàn**. Toàn bộ nhóm thanh toán, món, lịch sử và QR của phiên được giữ nguyên.
  ![Chuyển phiên sang bàn đang trống](../../shared/assets/screenshots/guide/extra-move-table.png)
- **Quản lý thực đơn (F01):** **Món ăn** (`/manage/dishes`) → bấm **Thêm món** hoặc menu **⋯** trên món để **Chỉnh sửa món**, **Đánh dấu tạm hết**, **Ẩn món**; món đã đặt vẫn giữ giá cũ.
  ![Quản lý món ăn và trạng thái món](../../shared/assets/screenshots/guide/extra-menu-management.png)
- **Phân quyền và tài khoản (F03):** **Tài khoản** (`/manage/accounts`), **Cài đặt → Nhận tiền** (`/manage/settings`). Chỉ Owner quản lý **Tài khoản**, **Đối soát giao dịch** và được ẩn món; Bếp không thấy dữ liệu tiền.
  ![Quản lý tài khoản nhân viên](../../shared/assets/screenshots/guide/extra-accounts.png)
- **SePay tự động (F08):** giải thích bằng sơ đồ trong [Luồng nghiệp vụ](../domain/use-cases-core-flows.md) (`UC-09`); không cần chuyển khoản thật tại buổi trình diễn. Trạng thái kiểm chứng và các điều cần lưu ý nằm ở [Luồng tính năng Seatly và kịch bản trình diễn](reference-demo-flows.md).

## Cứu hộ nhanh

- **Không thấy món bên Bếp:** kiểm tra đúng cửa sổ Bếp của Quán B → tải lại trang.
- **Không thấy nút Thanh toán:** kiểm tra đang ở tab **Đang phục vụ** và mở đúng nhóm thanh toán; hoặc mở **Bàn** → mở phiên → bấm **Thanh toán** ở nhóm muốn thu.
- **Quên mở ca:** cứ trình diễn **Tổng quan** bình thường; nói "Ca thu ngân là nghiệp vụ vận hành bổ sung, không ảnh hưởng báo cáo ngày."
- **Giao diện cập nhật chậm:** tải lại trang; dữ liệu đã lưu trên máy chủ, không mất.

## Authority và nguồn đối chiếu

Nhãn nút, tên mục và luồng thao tác được đối chiếu từ mã nguồn và ứng dụng local ngày 27/12/2026: `apps/web/src/app/guest/menu`, `apps/web/src/app/guest/orders`, `apps/web/src/app/(public)/t/[token]`, `apps/web/src/app/manage/{orders,kitchen,tables,cashier-shifts,dashboard,payment-reviews,dishes,accounts,settings}`; nhãn menu tại `apps/web/src/constants/menu-items.ts`; trạng thái món và bulk actions tại `apps/web/src/constants/order-item-status.ts`; luồng chọn/tạo tab tại `guest-entry-flow.tsx`; checkout theo tab tại `checkout-session-dialog.tsx` và `checkout-session-panel.tsx`. Ảnh minh họa trong `.zen/shared/assets/screenshots/guide/` được chụp trực tiếp từ ứng dụng local với dữ liệu Quán B - Demo ngày 27/12/2026 theo UI tab hiện tại (hai nhóm thanh toán tại Bàn 3, bảng Đơn hàng/Bếp gom theo bàn → nhóm thanh toán → món). Quy tắc nghiệp vụ và phạm vi xem [Luồng nghiệp vụ](../domain/use-cases-core-flows.md), [Danh mục tính năng](reference-feature-catalog.md) và [Màn hình và luồng trình diễn](reference-frontend-pages.md).
