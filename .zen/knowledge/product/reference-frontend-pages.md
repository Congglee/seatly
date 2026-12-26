---
title: Màn hình và luồng trình diễn Seatly cho một quán ăn
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Màn hình và luồng trình diễn Seatly cho một quán ăn

> Khách vào bằng QR bàn. Bếp xử lý từng món. Nhân viên theo dõi các bàn, giao món, thu tiền và chốt ca. Chủ quán xem doanh thu, đối soát giao dịch bất thường và quản lý tài khoản nhân viên. VietQR thủ công vẫn là mặc định; tự động đối soát qua SePay hoạt động khi cấu hình. Hồ sơ (tên hiển thị, ảnh đại diện) của Owner/Employee đã lưu qua API; đổi mật khẩu tự phục vụ chỉ còn hướng dẫn trên giao diện. UI hiện dùng Phosphor Icons và đã qua đợt làm mới giao diện (PR #38); luồng nghiệp vụ và đường dẫn giữ nguyên.

## 1. Cách kiểm tra

Kiến thức Next.js App Router dùng để xây các trang này (Server/Client Component, rendering, BFF, query, form) nằm ở [bộ tài liệu tham khảo Next.js](../nextjs/reference-nextjs-overview.md).

Đối chiếu 16 đường dẫn có `page.tsx` trong `apps/web/src/app` ngày 26/12/2026. Quyền vào trang quản lý dựa trên `requireStaffProfile` của từng trang; trang sau đăng nhập do `apps/web/src/constants/auth.ts` quyết định. Các thành phần trong một trang có thể yêu cầu quyền cao hơn.

“Đã nối API” mô tả đường gọi trong mã nguồn, qua lớp API trung gian của Next.js và backend Seatly. Lần rà soát này chưa chạy lại trình duyệt. Xem [danh mục tính năng](reference-feature-catalog.md) để phân biệt phần đã có với mục tiêu và [lộ trình](roadmap-implementation.md) để xem tiêu chí nghiệm thu.

## 2. Điểm vào và xác thực

- `/` — Chuyển người chưa đăng nhập đến `/login`. Khi có phiên nhân viên, `Owner` vào `/manage/dashboard`, `Employee` vào `/manage/orders`, `Kitchen` vào `/manage/kitchen`.
- `/login` — Đăng nhập bằng email và mật khẩu qua `/api/auth/login`. Phiên nhân viên dùng cookie `HttpOnly`. Chuẩn bị sẵn tài khoản theo vai trò. Không có luồng tự đăng ký quán.
- `/refresh-token` — Khôi phục phiên đăng nhập qua luồng refresh dùng chung ở client (Web Lock + singleflight, timeout cho lock và request) khi cookie access hết hạn. Lần đầu hiển thị loader toàn màn hình; lỗi tạm thời/timeout hiển thị card lỗi có `Thử lại` (giữ card, disable nút và hiện `Đang thử lại...` khi đang thử) và `Đăng nhập lại`; phiên hết hạn thật tự chuyển `/login`. Đây là đường dẫn kỹ thuật; không cần mục riêng trong trình đơn.

## 3. Khách tại bàn

Các trang sau dùng chung phiên bàn. Khi trình diễn, có thể mở hai điện thoại ở cùng bàn để kiểm tra hai đợt món cùng xuất hiện trên một hóa đơn.

- `/t/[token]` — Xem trước bàn, mở hoặc tham gia phiên. Người mở có thể nhập tên hiển thị. Người quét sau tham gia phiên đang mở. Kiểm tra cả mã sai và cảnh báo phiên kéo dài.
- `/tables/[number]?token=...` — Đường dẫn tương thích, chuyển sang `/t/[token]`. Thiếu mã thì hướng dẫn quét lại. Số bàn riêng lẻ không cấp quyền vào phiên.
- `/guest/menu` — Đã nối API thực đơn và gọi món. Tìm theo tên hoặc danh mục, chọn tùy chọn, số lượng, ghi chú, kiểm tra giỏ rồi gửi. Kiểm tra món ẩn, món hết và thao tác gửi lại khi mạng chậm. Khi phiên có `orderingPaused`, giao diện hiển thị thông báo chờ giao đủ món hoặc chờ chủ quán đối soát, khóa thao tác chọn mới và cập nhật qua Socket.IO.
- `/guest/orders` — Đã nối API và cập nhật thời gian thực. Xem từng đợt, hủy món `PENDING`, gọi nhân viên và yêu cầu tính tiền. `GuestPaymentQrPanel` hiển thị VietQR do quán tạo, số tiền và nội dung chuyển khoản; khi `settlementStatus` là `WAITING_SERVICE`, `REVIEW` hoặc `PAID`, ẩn QR và hiển thị trạng thái chờ giao/đối soát/đã thanh toán. Khi phiên đóng có xác nhận thanh toán, `/guest/orders` và `/guest/menu` chuyển sang màn hình `GuestPaymentSuccess` dùng dữ liệu `GET /guest/sessions/:sessionId/payment-result` và giữ trạng thái sau khi tải lại. Nút báo đã chuyển chỉ thông báo cho nhân viên và không làm khóa gọi thêm.

QR tĩnh trên bàn dùng để vào phiên. QR chuyển khoản do quán tạo lúc tính tiền. Khi hóa đơn thay đổi, không tiếp tục hướng khách dùng QR thanh toán cũ.

## 4. Màn hình vận hành

### `/manage/kitchen` — `Owner`, `Kitchen`

Đã nối API hàng đợi, `GET /kitchen/stats` và Socket.IO. Bếp nhận hoặc từ chối món, bắt đầu làm và báo xong. Trang gom nhóm món giống nhau theo món/tùy chọn/ghi chú kèm số phần theo bàn, hiển thị banner **Quán đang đông** khi từ 20 phần chưa xong hoặc món chờ quá 15 phút, nhãn **Chờ lâu** theo từng món và thẻ **Hiệu suất bếp hôm nay** (số lượt xong, tỷ lệ đúng hạn, thời gian chế biến trung bình). `READY` cho nhân viên biết có thể mang món ra. Bếp không xác nhận giao món hay thu tiền tại màn hình này.

### `/manage/orders` — `Owner`, `Employee`

Đã nối API và Socket.IO. Lọc đơn đang phục vụ và lịch sử, xem món theo phiên và đợt, kiểm tra lịch sử trạng thái, giao hoặc hủy món có lý do.

- `ServiceRequestQueue` nằm trong trang đơn hàng. Nhân viên nhận, hoàn tất hoặc hủy yêu cầu gọi phục vụ và tính tiền.
- `CheckoutSessionDialog` (bọc `CheckoutSessionPanel`, dùng chung với trang bàn) hiển thị món chưa giao, tổng tiền, số thực nhận và lý do chênh lệch. Khi phiên `WAITING_SERVICE` hoặc `REVIEW`, hiển thị cảnh báo, khóa nút xác nhận/đóng bỏ về và ẩn QR; chủ quán có liên kết mở trang đối soát. Có đường đóng phiên khi khách bỏ về khi không có giao dịch chờ.
- Với VietQR, nhân viên tạo mã, xem thông báo từ khách và kiểm tra tiền về trước khi xác nhận. Mã hiển thị dùng nội dung `SQ` của phiên bản QR. Nếu hóa đơn thay đổi, tải lại số liệu và đối chiếu thông báo chuyển khoản còn chờ.

### `/manage/tables` — `Owner`, `Employee`

Đã nối API bàn và phiên. Tạo, sửa, xem sức chứa, trạng thái hoạt động và bàn đang có khách. Chủ quán có thể ngưng bàn. Xem trước, sao chép và in QR; kiểm tra `NEXT_PUBLIC_APP_URL` để điện thoại truy cập được liên kết.

Trong phần sửa bàn, nhân viên có thể mở phiên hộ, đổi tên hiển thị, xem cảnh báo phiên dài, hủy món, mở hộp thoại thanh toán và chuyển phiên đang mở sang bàn `ACTIVE` đang trống qua dialog **Chuyển bàn**. Chuyển bàn giữ nguyên món, lịch sử, khách và QR thanh toán của phiên; ghi log và phát `session.table_moved`. Chưa có trang chi tiết phiên độc lập. Mở phiên hộ, gọi món hộ và chuyển bàn là ba thao tác khác nhau.

### `/manage/cashier-shifts` — `Owner`, `Employee`

Đã nối API `/cashier-shifts/current`, `/cashier-shifts/open`, `/cashier-shifts/:id/close`, `/cashier-shifts` và cập nhật qua Socket.IO khi thanh toán/đối soát thay đổi. Mở ca nhập tiền mặt đầu ca; thẻ ca hiển thị tiền mặt đã thu, chuyển khoản đã thu, tổng doanh thu, tiền mặt dự kiến và cảnh báo riêng khi có giao dịch SePay `WAITING_SERVICE`/`REVIEW` trong ca. Ca đã mở qua ngày hoặc từ 16 giờ hiển thị cảnh báo quá hạn trên thẻ ca và dialog chốt ca nhưng không tự động đóng. Dialog chốt ca nhập tiền kiểm đếm, bắt buộc lý do khi lệch và lưu snapshot; `Owner` xem lịch sử tất cả ca, `Employee` chỉ thấy ca do mình mở. Ca lịch sử kéo qua ngày hiển thị thêm breakdown doanh thu theo ngày; giao dịch SePay đang chờ chưa tính vào bản chốt ca.

### `/manage/dishes` — `Owner`, `Employee`

Đã nối API danh mục, món và tùy chọn. Quản lý giá, thời gian chế biến, ảnh, trạng thái `ACTIVE`, `SOLD_OUT`, `HIDDEN` theo quyền. Phần danh mục nằm trong trang món; chỉ xóa danh mục rỗng. Có thể nhập URL ảnh hoặc tải ảnh qua `/api/uploads/images` khi đã cấu hình UploadThing.

## 5. Chủ quán và cài đặt

### `/manage/dashboard` — `Owner`

Đã nối `GET /reports/overview`. Chọn ngày theo `Asia/Ho_Chi_Minh`, xem doanh thu thực nhận, phiên mở/đóng, món chờ bếp, biểu đồ và món bán chạy. Đối chiếu `EXACT`, `UNDERPAID`, `OVERPAID` và `ABANDONED_UNPAID`. Khi demo, ghi số đầu kỳ rồi kiểm tra phần tăng sau mỗi lượt thanh toán. Báo cáo theo ngày chưa phải báo cáo chốt ca.

### `/manage/payment-reviews` — `Owner`

Trang **Đối soát giao dịch** (giữ đường dẫn cũ) đã nối API `/reconciliation/summary`, `/reconciliation/ledger`, `/payment-reviews` và `/payment-reviews/:id/resolve`, cập nhật qua Socket.IO. Bộ lọc khoảng ngày theo `Asia/Ho_Chi_Minh` (mặc định hôm nay) áp dụng cho tổng hợp và sổ; tổng hợp gồm thực nhận/phải thu/chênh lệch, khớp/thiếu/thừa, phương thức/nguồn xác nhận và khoản đang chờ hiện tại. Sổ giao dịch lọc theo loại/trạng thái, tìm theo mã QR/hóa đơn, bàn, khách, mã giao dịch ngân hàng, phân trang cursor; hiển thị trạng thái `PENDING`, `INVALIDATED`, `WAITING_SERVICE`, `REVIEW`, `SUCCESS`, `DISMISSED`. Tab **Cần xử lý** giữ luồng xử lý `REVIEW` kèm bàn, số tiền, tài khoản đã che, lý do cần kiểm tra, hóa đơn hiện tại, số món chưa giao và thời điểm nhận; chủ quán nhập lý do bắt buộc để ghi nhận đã thu hoặc kết thúc kiểm tra. QR chưa có TTL tự động; “Hết hiệu lực” dựa trên `invalidatedAt`. `Employee` không có mục trình đơn và bị backend chặn.

### `/manage/accounts` — `Owner`

Đã nối API thật `/accounts` qua BFF. Chủ quán xem danh sách (kèm ảnh đại diện) và lọc theo tên/email/ID, vai trò, trạng thái; thêm tài khoản `Employee`/`Kitchen`; sửa tên, email, vai trò, đặt lại mật khẩu, đặt hoặc xóa ảnh đại diện cho mọi tài khoản; ngưng hoặc kích hoạt lại tài khoản. Giao diện khóa thao tác tự đổi vai trò/trạng thái của tài khoản đang đăng nhập, kiểm tra hạn mức `maxStaff` và hiển thị lỗi ràng buộc một chủ quán hoạt động. `Owner`/`Employee` tự cập nhật tên hiển thị và ảnh đại diện tại `/manage/settings`.

### `/manage/settings` — `Owner`, `Employee`

Các phần sau đã nối API hoặc chỉ hiển thị hướng dẫn:

- **Nhận tiền, Hạn mức, Lịch sử:** chỉ `Owner`. Đã nối API tương ứng với `/settings/payment-account`, `/settings/limits` và `/audit-logs`. Tài khoản VietQR xác định nơi nhận tiền; khi bật SePay, BIN và số tài khoản này phải khớp cấu hình môi trường. Trang cài đặt không chứa webhook secret/API key.
- **Hồ sơ:** `Owner`/`Employee` cập nhật tên hiển thị và ảnh đại diện qua `PATCH /auth/me`; email, vai trò và quán chỉ xem. `profile-section.tsx` tải ảnh lên UploadThing qua `/api/uploads/images`, lưu thay đổi và hiển thị trạng thái lỗi/đang xử lý.
- **Bảo mật:** `security-section.tsx` chỉ hiển thị hướng dẫn đổi mật khẩu; chưa có thao tác đổi mật khẩu trên máy chủ.
- **Giao diện:** tùy chỉnh cách hiển thị. Chưa có phần cấu hình đầy đủ các ngưỡng cảnh báo và sức xử lý bếp.

## 6. Thanh toán tự động và các phần còn lại

### `M` · Thanh toán tự động, đã triển khai

Các màn hình hiện tại đã xử lý trạng thái đối soát qua SePay:

1. **Khách, `/guest/menu` và `/guest/orders`:** khi đã khớp đủ tiền nhưng còn món, tạm khóa gửi đợt mới trên mọi thiết bị, ẩn QR và giải thích đang chờ giao món. Vẫn cho xem đơn và gọi nhân viên. Nếu khách chỉ báo đã chuyển, chưa khóa gọi thêm. Khi có ngoại lệ, nhắc khách chờ quán kiểm tra và không chuyển lại. Khi phiên đóng có thanh toán, hiển thị màn hình “Thanh toán thành công” và giữ trạng thái khi tải lại; không suy ra đã thanh toán chỉ từ việc mất quyền vào phiên.
2. **Nhân viên, `/manage/orders` và `/manage/tables`:** dùng chung trạng thái trong `CheckoutSessionDialog`; hiển thị món chưa giao và cảnh báo không thu thêm. Giữ thao tác giao món. Sau lần giao cuối, chỉ hiển thị bàn trống khi máy chủ xác nhận đã đóng phiên. `Employee` chỉ thấy cảnh báo, không có quyền xử lý ngoại lệ.
3. **Chủ quán, `/manage/payment-reviews`:** trang Đối soát giao dịch gồm tab Cần xử lý (chỉ giao dịch `REVIEW`, xử lý kèm lý do) và Sổ giao dịch (khoản thu đã xác nhận, giao dịch ngân hàng chưa ghi thu, QR thanh toán; lọc/tìm kiếm/phân trang cursor; cập nhật qua Socket.IO). Trên `/manage/dashboard`, chỉ tính khoản đã xác nhận một lần. Không hiển thị thông tin ngân hàng cho bếp.
4. **Mất kết nối:** khi mở lại trang hoặc nối lại mạng, tải trạng thái từ máy chủ trước khi cho xác nhận tiếp. Socket.IO phát sự kiện trạng thái thanh toán và đối soát cho đúng quyền/phòng.

Luồng khách dùng `GuestPaymentQrPanel` trong `guest/orders/_components/orders-content.tsx`; thành phần `payment-qr-dialog.tsx` cũ đã được gỡ. Kiểm thử giao diện tự động chưa có; cần kiểm tra thủ công trên trình duyệt với cấu hình thật.

### Các phần có thể làm sau

- `P` — Gọi món hộ trong phiên đang mở (`UC-08`); cấu hình nâng cao ngưỡng bếp/ETA và cờ gấp. Tài khoản nhân viên, chuyển bàn, điều phối bếp nâng cao và chốt ca thu ngân đã có triển khai; xem các mục trên.
- `S` — Cân nhắc cấu hình ngưỡng vận hành, thống kê thời gian chế biến và thời gian phản hồi. Tận dụng màn hình bếp và báo cáo hiện có nếu phù hợp.
- `F` — Không thiết kế trang đăng ký quán, chọn chi nhánh, quản trị nền tảng, nạp tiền hay quản lý thuê bao cho bản một quán.

## 7. Kiểm tra nhanh trước khi trình diễn

- Dùng các phiên trình duyệt riêng cho chủ quán, phục vụ, bếp và khách. Kiểm tra cả quyền vào bằng đường dẫn trực tiếp.
- Gọi hai đợt, từ chối một món và giao các món còn lại. So sánh trạng thái trên điện thoại, bếp và trang đơn hàng.
- Chạy riêng một phiên tiền mặt và một phiên VietQR thủ công. Kiểm tra thông báo đã chuyển của khách chưa làm bàn trống. Sau xác nhận, tải lại trang bàn và báo cáo để đối chiếu.
- Có thể đổi tên hiển thị và ảnh đại diện tại `/manage/settings` (Owner/Employee) hoặc `/manage/accounts` (Owner); thao tác đổi mật khẩu tự phục vụ chỉ là hướng dẫn nên bỏ qua khi trình diễn, dùng đặt lại mật khẩu ở `/manage/accounts` nếu cần. Chỉ trình diễn xác nhận tự động khi có bằng chứng theo [tiêu chí nghiệm thu](roadmap-implementation.md#7-tiêu-chí-nghiệm-thu).
