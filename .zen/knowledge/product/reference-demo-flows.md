---
title: Luồng tính năng Seatly và kịch bản trình diễn
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Luồng tính năng Seatly và kịch bản trình diễn

> TL;DR: Seatly có 10 luồng tính năng F01–F10, gom thành 4 nhóm chức năng xoay quanh phiên bàn. Khi trình diễn, đi theo một bàn từ quét QR đến thu tiền và báo cáo (F02 → F04 → F05 → F06 → F07 → F10); nhánh SePay (F08–F09) để cuối làm điểm nhấn.

## Mục đích và cách đọc

Tài liệu này để nắm nhanh các luồng tính năng và mức ưu tiên khi trình diễn. Thao tác bấm từng bước, câu nói gợi ý và kết quả cần thấy nằm ở [Hướng dẫn thao tác trình diễn từng bước](guide-demo-walkthrough.md). Quy tắc đầy đủ nằm ở [Danh mục tính năng](reference-feature-catalog.md), [Màn hình và luồng trình diễn](reference-frontend-pages.md) và [Luồng nghiệp vụ](../domain/use-cases-core-flows.md).

Mã F01–F10 dùng để tham chiếu nhanh khi trình bày, tương ứng các luồng nghiệp vụ `UC-01`–`UC-09` và quyết định `D-036`–`D-045`. Mức độ dưới đây là **ưu tiên khi trình diễn**, không phải trạng thái phát triển: trong danh mục tính năng, các tính năng thuộc 10 luồng đều mang mức `M` (cốt lõi).

- **Core (chính):** bắt buộc có trong buổi trình diễn để kể trọn vòng đời một bàn.
- **Điểm nhấn (quan trọng, nâng cao):** thể hiện chiều sâu nghiệp vụ và khác biệt của Seatly; trình diễn thật nếu đã cấu hình, không thì trình bày ngắn trên màn hình.
- **Nền tảng (bổ trợ):** cần để hệ thống chạy đúng; khi trình diễn chỉ mở nhanh hoặc nói khi được hỏi.

Dùng chung cho cả 10 luồng: 4 vai trò `Guest`, `Kitchen`, `Employee`, `Owner` (Owner làm được cả việc bếp và phục vụ); phân quyền lấy từ `Membership`, dữ liệu giới hạn theo từng quán; cập nhật realtime qua Socket.IO; lưu lịch sử thao tác quan trọng.

```text
Chuẩn bị:  F01 Thực đơn  →  F02 Bàn/QR & phiên  →  F03 Tài khoản & nhận tiền
Phục vụ:   F04 Khách gọi nhiều đợt  →  F05 Bếp  →  F06 Giao món & yêu cầu
Thu tiền:  F07 Tiền mặt / VietQR thủ công  →  (F08 SePay tự động  →  F09 Đối soát & ngoại lệ)
Sau bán:   F10 Chốt ca thu ngân & báo cáo doanh thu
```

## Nhóm 1 — Chuẩn bị vận hành (F01–F03)

Bảng dưới cho biết dữ liệu và quyền nào phải có trước khi mở bàn.

| Mã  | Luồng — ai dùng                                                        | Công dụng và màn hình                                                                                                                                                                                                                                                                                                                                         | Mức độ   |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| F01 | Thiết lập thực đơn, tùy chọn, trạng thái phục vụ — `Owner`, `Employee` | Tạo danh mục, món, giá VND, thời gian chế biến, ảnh; tùy chọn phẳng không đổi giá; trạng thái `ACTIVE` / `SOLD_OUT` / `HIDDEN` (chỉ Owner được ẩn món). Không xóa cứng; món đã gọi giữ nguyên tên, giá, tùy chọn tại lúc đặt. Màn hình: **Món ăn** (`/manage/dishes`).                                                                                        | Nền tảng |
| F02 | Quản lý bàn, mã QR và phiên phục vụ — `Owner`, `Employee`, `Guest`     | Mỗi bàn gắn QR tĩnh, tối đa một phiên mở; khách quét mã mở phiên hoặc tham gia phiên đang có. Nhân viên mở phiên hộ, đổi tên hiển thị và **chuyển bàn** (giữ nguyên món, lịch sử, QR thanh toán; chặn bàn có khách hoặc bàn tạm ngưng). Màn hình: **Bàn** (`/manage/tables`), khách vào `/t/[token]`.                                                         | Core     |
| F03 | Quản lý tài khoản nhân viên, phân quyền, cấu hình quán — `Owner`       | Đăng nhập theo vai trò; Owner tạo/sửa tài khoản `Employee`/`Kitchen`, đặt lại mật khẩu, ngưng/kích hoạt, áp dụng `maxStaff` và ràng buộc một Owner hoạt động mỗi quán. Cấu hình tài khoản nhận tiền, xem hạn mức (30 bàn, 60 món, 8 nhân viên) và lịch sử thao tác. Màn hình: `/login`, **Tài khoản** (`/manage/accounts`), **Cài đặt** (`/manage/settings`). | Nền tảng |

## Nhóm 2 — Phục vụ tại bàn (F04–F06)

Bảng dưới trả lời: khách gọi món thế nào, bếp làm gì và nhân viên giao món ra sao.

| Mã  | Luồng — ai dùng                                                                    | Công dụng và màn hình                                                                                                                                                                                                                                                                                      | Mức độ |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| F04 | Khách quét QR và gọi món nhiều đợt — `Guest`, `Kitchen`, `Employee`                | Nhiều điện thoại cùng bàn mở/nhập một phiên; mỗi lần gửi là một đợt (`OrderBatch`) trong cùng hóa đơn. Chống gửi trùng khi mạng chậm, lưu tên/giá/tùy chọn/ghi chú tại lúc đặt, bếp nhận món ngay. Màn hình: `/guest/menu`, `/guest/orders`.                                                               | Core   |
| F05 | Bếp tiếp nhận, chế biến và điều phối món — `Kitchen`, `Owner`                      | Hàng đợi theo hạn dự kiến (`dueAt`); trạng thái `PENDING → ACCEPTED → PREPARING → READY`; bếp từ chối món có lý do. Món giống nhau được gom theo bàn; cảnh báo **Quán đang đông** khi từ 20 phần chưa xong hoặc món chờ quá 15 phút; thẻ **Hiệu suất bếp hôm nay**. Màn hình: **Bếp** (`/manage/kitchen`). | Core   |
| F06 | Giao món, xử lý yêu cầu hỗ trợ và yêu cầu tính tiền — `Employee`, `Owner`, `Guest` | Nhân viên xác nhận giao món `READY → SERVED` (bếp không tự xác nhận giao). Khách gọi nhân viên hoặc yêu cầu tính tiền, mỗi loại tối đa một yêu cầu mở trong phiên; nhân viên tiếp nhận rồi hoàn tất; khách chỉ hủy được khi còn `PENDING`. Màn hình: **Đơn hàng** (`/manage/orders`), `/guest/orders`.     | Core   |

## Nhóm 3 — Thanh toán và đối soát (F07–F09)

Bảng dưới cho biết tiền được thu, đối chiếu và xử lý ngoại lệ thế nào.

| Mã  | Luồng — ai dùng                                                                  | Công dụng và màn hình                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Mức độ    |
| --- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| F07 | Lập hóa đơn, thu tiền mặt / VietQR thủ công — `Employee`, `Owner`, `Guest`       | Hóa đơn gồm các món chưa hủy/từ chối; cảnh báo món chưa giao; chống hóa đơn cũ bằng `billVersion`. Đủ tiền không cần lý do, thiếu/thừa bắt buộc nhập lý do. Khách báo "đã chuyển" chỉ để nhân viên tham khảo, không tự chốt. Xác nhận ghi đúng một khoản thu, đóng phiên, trả bàn; khách bỏ về ghi `ABANDONED_UNPAID`, không tính doanh thu. Mở từ nút thanh toán trong **Đơn hàng** / **Bàn**.                                                                                                                        | Core      |
| F08 | Tự động đối soát chuyển khoản qua SePay — `Guest`, `Employee`, `Owner`, hệ thống | Nghe webhook (thông báo giao dịch do SePay gọi sang máy chủ) tại `/webhooks/sepay`, mặc định tắt; xác thực chữ ký HMAC hoặc khóa API, chống trùng giao dịch. Khớp đúng tài khoản nhận, QR còn hiệu lực, hóa đơn, số tiền, phiên mở: nếu đã giao đủ món thì tự ghi thu một lần và đóng phiên. Tiền về trước khi giao đủ thì giữ `WAITING_SERVICE`, giữ bàn bận, khóa gọi thêm mọi thiết bị và tự hoàn tất khi giao món cuối. Sai lệch chuyển `REVIEW` cho Owner. Hiển thị trên `/guest/orders` và hộp thoại thanh toán. | Điểm nhấn |
| F09 | Xử lý ngoại lệ và sổ đối soát giao dịch — `Owner`                                | Trang **Đối soát giao dịch**: tổng hợp theo khoảng ngày (phải thu, thực nhận, chênh lệch, khớp/thiếu/thừa, khoản đang chờ) và sổ hợp nhất gồm khoản thu đã xác nhận, giao dịch ngân hàng chưa ghi thu, QR `PENDING`/`INVALIDATED`; lọc, tìm kiếm, phân trang. Tab **Cần xử lý** để Owner `APPLY` hoặc `DISMISS` giao dịch `REVIEW` kèm lý do. `Employee` chỉ thấy cảnh báo, `Kitchen` không thấy dữ liệu tiền. Màn hình: **Đối soát giao dịch** (`/manage/payment-reviews`).                                           | Điểm nhấn |

## Nhóm 4 — Sau phục vụ (F10)

Bảng dưới trả lời: sau khi thu tiền, quán chốt ca và nhìn lại doanh thu ở đâu.

| Mã  | Luồng — ai dùng                                                | Công dụng và màn hình                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Mức độ                                                                     |
| --- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| F10 | Quản lý ca thu ngân và báo cáo doanh thu — `Owner`, `Employee` | **Ca thu ngân:** mỗi quán một ca mở; nhập tiền mặt đầu ca, chốt ca bằng tiền kiểm đếm, lệch bắt buộc nhập lý do; ca mở qua ngày hoặc từ 16 giờ có cảnh báo quá hạn nhưng không tự đóng; ca qua ngày có bảng doanh thu theo từng ngày; khoản SePay đang chờ hiển thị riêng, chưa cộng doanh thu (**Ca thu ngân**, `/manage/cashier-shifts`). **Báo cáo ngày** (Owner): doanh thu theo số thực nhận, ngày tính theo `Asia/Ho_Chi_Minh`, số phiên, món chờ bếp, món bán chạy, các nhóm `EXACT`/`UNDERPAID`/`OVERPAID`/`ABANDONED_UNPAID` (**Tổng quan**, `/manage/dashboard`). | Core (phần báo cáo ngày); chốt ca là nghiệp vụ vận hành nên trình diễn kèm |

## Kịch bản trình diễn

Hướng dẫn thao tác từng bước (chuẩn bị 4 cửa sổ, 6 chặng theo một bàn, câu nói gợi ý, kết quả cần thấy, câu hỏi thường gặp và cứu hộ nhanh) nằm ở [Hướng dẫn thao tác trình diễn từng bước](guide-demo-walkthrough.md).

Tóm tắt 6 chặng: F02, F04 (khách quét QR, gọi 2 đợt) → F05 (bếp xử lý) → F06 (giao món, xử lý yêu cầu) → F07 (thu tiền, đóng phiên) → F10, F09 (báo cáo, ca thu ngân, đối soát). Nhánh SePay F08–F09 để cuối làm điểm nhấn.

## Lưu ý để không nói quá khi trình diễn

- **Chưa có gọi món hộ** (`UC-08`); mở phiên hộ thì đã có. Cờ gấp và cấu hình ngưỡng bếp nâng cao chưa triển khai.
- **Đổi mật khẩu tự phục vụ** trên `/manage/settings` mới chỉ là hướng dẫn, chưa lưu trên máy chủ; cần đổi thì Owner dùng đặt lại mật khẩu ở `/manage/accounts`. Hồ sơ (tên hiển thị, ảnh đại diện) đã lưu qua API.
- **SePay mặc định tắt** (`SEPAY_ENABLED=false`); muốn trình diễn thật cần tài khoản nhận tiền khớp BIN/gateway và webhook HTTPS công khai. Bằng chứng hiện có: local và staging đã tự ghi thu bằng giao dịch thật 5.000 ₫; production đã nhận webhook thật và xử lý ngoại lệ `DISMISS`, **chưa có giao dịch thật khớp phiên nào trên production** (xem [PRODUCT](../../../PRODUCT.md) và [OQ-18](../domain/open-questions-business.md)).
- **QR thanh toán chưa có thời hạn tự hết hiệu lực**; "Hết hiệu lực" phản ánh `invalidatedAt`.
- **Ngoài phạm vi:** đăng ký quán công khai, đa chi nhánh, ví nội bộ, kho/định lượng, gộp/tách hóa đơn, hoàn tiền, đặt bàn, giao hàng, POS/máy in, khuyến mại/tích điểm. Hạn mức kỹ thuật hiện tại: 30 bàn, 60 món, 8 nhân viên.

## Authority và nguồn đối chiếu

Tài liệu là bản tổng hợp phục vụ trình diễn (Derived), không thay thế nguồn gốc. Các nguồn đã đối chiếu:

- Phạm vi và trạng thái tính năng: [Danh mục tính năng](reference-feature-catalog.md) (Authoritative cho phạm vi), [Lộ trình triển khai](roadmap-implementation.md).
- Luồng nghiệp vụ và quy tắc: [Luồng nghiệp vụ](../domain/use-cases-core-flows.md), [Quy tắc nghiệp vụ](../domain/rules-business-rules.md), [Nhật ký quyết định](../domain/decisions-business-log.md#quyết-định-ngày-21122026) (`D-036`–`D-045`).
- Màn hình, đường dẫn và hành vi quan sát ngày 26/12/2026: [Màn hình và luồng trình diễn](reference-frontend-pages.md), [PRODUCT](../../../PRODUCT.md), [README](../../../README.md); đã đối chiếu thêm `apps/web/src/constants/menu-items.ts` và các `page.tsx` dưới `apps/web/src/app`.
- Dữ liệu mẫu và lệnh reset: [data-constraints](../domain/data-constraints.md).
